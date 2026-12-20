using System;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Text;
using System.Drawing;
using System.Linq;
using System.Windows.Forms;
using System.Speech.Recognition;
using System.Speech.Synthesis;
using System.Web.Script.Serialization;
using System.Threading.Tasks;
using System.Collections.Generic;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

partial class Pitwall : Form {
    const string Page = "https://pitwall.example/index.html";
    readonly string home = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Pitwall");
    readonly WebView2 web = new WebView2();
    readonly JavaScriptSerializer json = new JavaScriptSerializer();
    readonly Timer flush = new Timer { Interval = 32 };
    readonly List<string> packets = new List<string>();
    UdpClient socket;
    SpeechRecognitionEngine mic;
    SpeechSynthesizer speaker;
    string listen = "off", source, error;
    int count;
    long last;
    bool full;

    [STAThread] static void Main(){
        Application.EnableVisualStyles();
        Application.Run(new Pitwall());
    }
    public Pitwall(){
        Text = "Pitwall  /  F1 25 Race Engineer";
        Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        BackColor = Color.FromArgb(10,12,15);
        MinimumSize = new Size(900,620);
        Size = new Size(1440,920);
        StartPosition = FormStartPosition.CenterScreen;
        WindowState = FormWindowState.Maximized;
        web.Dock = DockStyle.Fill;
        web.DefaultBackgroundColor = BackColor;
        Controls.Add(web);
        flush.Tick += (o,e) => {
            PollWheel();
            lock(packets){
                if(packets.Count>0 || error!=null){
                    Send(new {kind="udp", data=packets.ToArray(), source, count, error});
                    packets.Clear();
                    error=null;
                }
            }
        };
        Shown += Init;
        FormClosed += (o,e) => {
            flush.Stop();Silence();DropWheel();if(direct!=null)direct.Dispose();
            if(socket!=null) socket.Close();
            StopListening();
            if(speaker!=null) speaker.Dispose();
            if(inference!=null) try {inference.Kill();} catch {}
        };
    }
    async void Init(object sender, EventArgs args){
        try {
            Directory.CreateDirectory(home);
            var env=await CoreWebView2Environment.CreateAsync(null, Path.Combine(home,"WebView"));
            await web.EnsureCoreWebView2Async(env);
            var core=web.CoreWebView2;
            core.SetVirtualHostNameToFolderMapping("pitwall.example",Path.Combine(Application.StartupPath,"app"),CoreWebView2HostResourceAccessKind.Deny);
            core.Settings.AreDefaultContextMenusEnabled=false;
            core.Settings.AreBrowserAcceleratorKeysEnabled=false;
            core.Settings.IsZoomControlEnabled=false;
            core.NavigationStarting += (o,e)=> {e.Cancel=e.Uri!=Page;};
            core.NewWindowRequested += (o,e)=> {e.Handled=true;};
            core.WebMessageReceived += (o,e)=>{
                if(e.Source!=Page)return;
                try{ Command(json.Deserialize<Dictionary<string,string>>(e.TryGetWebMessageAsString())); }
                catch(Exception ex){ Send(new {kind="error",message=ex.Message}); }
            };
            core.Navigate(Page);
            flush.Start();
        }catch(Exception ex){
            MessageBox.Show("Please install Microsoft Edge WebView2 Runtime and extract the full ZIP.\n"+ex.Message,"Pitwall");
            Close();
        }
    }
    void Send(object msg){
        if(IsDisposed||Disposing||!IsHandleCreated)return;
        if(InvokeRequired){try{BeginInvoke(new Action<object>(Send),msg);}catch(InvalidOperationException){}return;}
        if(web.CoreWebView2!=null)web.CoreWebView2.PostWebMessageAsJson(json.Serialize(msg));
    }
    void Command(Dictionary<string,string> m){
        switch(m["kind"]){
            case "init":
                var ips=Dns.GetHostAddresses(Dns.GetHostName()).Where(x=>x.AddressFamily==AddressFamily.InterNetwork).Select(x=>x.ToString()).ToArray();
                try{speaker=new SpeechSynthesizer();systemVoice=speaker.Voice.Name;}catch{}
                var voices=speaker==null?new string[0]:speaker.GetInstalledVoices().Where(x=>x.Enabled).Select(x=>x.VoiceInfo.Name).ToArray();
                Send(new {kind="info",ips,voices,ai=Installed,neural=HasVoice,pocket=HasPocket,clips=Clips});
                break;
            case "port": Bind(int.Parse(m["value"]),m["filter"],m["mirror"]);break;
            case "listen": Listen(m["value"]);break;
            case "say": Say(m);break;
            case "voiceInstall": InstallVoice();break;
            case "chooseClip": ChooseClip(m["value"]);break;
            case "wheel": SelectWheel(m["value"]);break;
            case "cancel": if(inference!=null)try{inference.Kill();}catch{} break;
            case "fullscreen":
                full=!full;
                WindowState=FormWindowState.Normal;
                FormBorderStyle=full?FormBorderStyle.None:FormBorderStyle.Sizable;
                WindowState=FormWindowState.Maximized;
                Send(new {kind="fullscreen",full});break;
            case "install": InstallModel();break;
            case "ask": Ask(m["value"],m["id"]);break;
        }
    }
    Prompt speaking;
    void FinishSpeech(object o, SpeakCompletedEventArgs e){
        if(e.Prompt==speaking)Send(new {kind="spoken"});
    }
    void Bind(int port,string filter,string mirror){
        if(socket!=null)socket.Close();
        socket=null;
        lock(packets){packets.Clear();source=null;last=0;count=0;}
        if(port==0)return;
        try{
            if(filter.Length>0)filter=IPAddress.Parse(filter).ToString();
            IPEndPoint target=null;
            if(mirror.Length>0){
                var ip=IPAddress.Parse(mirror);
                byte[] parts=ip.GetAddressBytes();
                bool local=parts.Length==4&&(parts[0]==10||(parts[0]==172&&parts[1]>=16&&parts[1]<=31)||(parts[0]==192&&parts[1]==168));
                if(!local||parts[3]==255||parts[3]==0||Dns.GetHostAddresses(Dns.GetHostName()).Contains(ip))
                    throw new Exception("Use the other PC's private LAN IPv4 address for mirroring.");
                target=new IPEndPoint(ip,port);
                filter="127.0.0.1";
            }
            var client=new UdpClient(AddressFamily.InterNetwork);
            client.ExclusiveAddressUse=true;
            try {client.Client.Bind(new IPEndPoint(IPAddress.Any,port));}
            catch {client.Close();throw;}
            socket=client;
            Task.Run(()=>Receive(client,filter,target));
            Send(new {kind="bound",port});
        }catch(Exception ex){Send(new {kind="socketError",message=ex.Message});}
    }
    void Receive(UdpClient client,string filter,IPEndPoint target){
        var endpoint=new IPEndPoint(IPAddress.Any,0);
        try{
            while(client==socket){
                byte[] bytes=client.Receive(ref endpoint);
                if(bytes.Length<29 || bytes.Length>1500)continue;
                string ip=endpoint.Address.ToString();
                if(filter!=""&&ip!=filter)continue;
                var format=BitConverter.ToUInt16(bytes,0);
                if(format!=2025&&format!=2026){
                    if(format>=2020&&format<=2027)error="Received "+format+". Select UDP Format 2025 or 2026.";
                    continue;
                }
                if(bytes[6]==5||(bytes[6]>12&&bytes[6]!=16))continue;
                // Only localhost traffic may be mirrored. LAN packets never forward.
                if(target!=null&&ip=="127.0.0.1"){
                    try{ client.Send(bytes,bytes.Length,target); }
                    catch(SocketException){error="Could not mirror to the other PC. Check its address.";}
                }
                lock(packets){
                    if(client!=socket)return;
                    long now=DateTime.UtcNow.Ticks;
                    if(ip!=source&&now-last<TimeSpan.TicksPerSecond*5)continue;
                    source=ip;
                    last=now;
                    count++;
                    if(packets.Count<128)packets.Add(Convert.ToBase64String(bytes));
                }
            }
        } catch(ObjectDisposedException){} catch(SocketException ex){
            if(client==socket)Send(new {kind="socketError",message=ex.Message});
        }
    }
    void StopListening(){
        var old=mic;
        mic=null;
        if(old!=null){old.RecognizeAsyncCancel();old.Dispose();}
    }
    void Listen(string mode){
        if(mode==listen&&mic!=null)return;
        StopListening();
        listen=mode;
        if(mode=="off")return;
        try{
            var en=SpeechRecognitionEngine.InstalledRecognizers().FirstOrDefault(x=>x.Culture.TwoLetterISOLanguageName=="en");
            if(en==null)throw new Exception("Install an English speech pack in Windows Language settings.");
            var engine=mic=new SpeechRecognitionEngine(en);
            var grammar=new GrammarBuilder{Culture=en.Culture};
            string[] commands=new string[0];
            if(mode=="wake")grammar.Append("hey engineer");
            else{
                commands=new[]{"fuel","tyres","tyre wear","gap ahead","gap behind","weather","race update","battery","damage","when should I box","radio check","last lap","strategy","pace","penalties","track temperature","pit window","position","how is my fuel","how are my tyres","how many laps left","what is the gap ahead","what is the gap behind","track limits","how much fuel do I have","how is my pace","front left temperature","front right temperature","rear left temperature","rear right temperature","what tyres are they on","who is behind me","where am I losing time","gap to pole","time left","pit speed limit","tyre pressures","what about behind","how many warnings","how is my teammate doing","say again","repeat","what is my best lap","where will I rejoin","what is the fastest lap","sector one","sector two","sector three","how many stops","will it rain","are we catching them"};
                grammar.Append(new Choices(commands));
                try{engine.LoadGrammar(new DictationGrammar());}catch(InvalidOperationException){}
            }
            engine.LoadGrammar(new Grammar(grammar));
            // Windows may reject a short, correctly transcribed command if dictation
            // competes with the phrase list. Recover only in an already-open question.
            engine.SpeechRecognitionRejected+=(o,e)=>{
                if(mic!=engine||mode!="ask"||e.Result==null)return;
                if(e.Result.Confidence>=.43f&&commands.Contains(e.Result.Text,StringComparer.OrdinalIgnoreCase))
                    Send(new{kind="heard",mode,text=e.Result.Text});
                else Send(new{kind="unclear"});
            };
            engine.SpeechRecognized+=(o,e)=>{
#if SIMULATED_SPEECH
                Console.WriteLine("Recognition: "+e.Result.Text+" "+e.Result.Confidence);
#endif
                if(mic==engine&&e.Result.Confidence>=(mode=="wake"?.65f:.28f))
                    Send(new {kind="heard",mode,text=e.Result.Text});
            };
            engine.RecognizeCompleted+=(o,e)=>{
                if(mic==engine&&e.Error!=null)Send(new {kind="micError",message=e.Error.Message});
            };
            #if SIMULATED_SPEECH
            engine.SetInputToWaveStream(TestSpeech(mode));
#else
            engine.SetInputToDefaultAudioDevice();
#endif
            engine.RecognizeAsync(RecognizeMode.Multiple);
            Send(new {kind="listening",mode});
        }catch(Exception ex){StopListening();Send(new {kind="micError",message=ex.Message});}
    }
}
