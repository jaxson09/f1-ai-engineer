// Compiled only by tests/desktop.ps1. Exercise the app from inside its own WebView.
using System;
using System.IO;
using System.Threading.Tasks;
using System.Windows.Forms;
using System.Net.Sockets;
using System.Text;
using System.Speech.Synthesis;
using System.Speech.Recognition;

partial class Pitwall {
    [STAThread] public static void RunTests(){
        Application.EnableVisualStyles();
        var app=new Pitwall();
        app.Shown+=app.Test;
        Application.Run(app);
    }
    async Task<string> JS(string script){
        return await web.CoreWebView2.ExecuteScriptAsync(script);
    }
    async Task Until(string check,int timeout=10000){
        for(int i=0;i<timeout/100;i++){
            if(await JS(check)=="true")return;
            await Task.Delay(100);
        }
        throw new Exception("Timeout: "+check+"; "+await JS("['connection','reply','diagnostics','aiState','toast'].map(i=>document.getElementById(i)?.textContent)"));
    }
    MemoryStream TestSpeech(string mode){
        var audio=new MemoryStream();
        using(var synth=new SpeechSynthesizer()){
            synth.SetOutputToWaveStream(audio);
            synth.Speak(mode=="wake"?"Hey engineer":"fuel");
            synth.SetOutputToNull();
        }
        audio.Position=0;
        return audio;
    }
    async void Test(object o,EventArgs e){
        try{
            for(int i=0;web.CoreWebView2==null&&i<100;i++)await Task.Delay(100);
            await Until("document.querySelectorAll('.row').length===21");
            await Until("document.getElementById('voiceName').options.length>=2");
            Console.WriteLine("Demo and voice list OK");
            await Until("document.getElementById('device').options[0].textContent!=='Scanning…'||document.getElementById('buttonState').innerText.includes('unavailable')");
            Console.WriteLine("Real device enumeration: "+await JS("document.getElementById('device').options.length-1"));
            // Only inject the UI-level test inputs. No physical button press is assumed.
            await JS("document.getElementById('settings').click(); document.getElementById('openWheel').click()");
            string virtualId=Guid.NewGuid().ToString();
            Send(new{kind="devices",devices=new[]{new{id=virtualId,name="Wheel input test",kind="Driving"}}});
            await Until("document.getElementById('device').options.length===2");
            await JS("document.getElementById('device').selectedIndex=1;document.getElementById('device').dispatchEvent(new Event('change'))");
            await Task.Delay(250);
            Send(new{kind="devices",devices=new[]{new{id=virtualId,name="Wheel input test",kind="Driving"}}});
            Send(new{kind="wheelReady",id=virtualId,buttons=24,labels=new System.Collections.Generic.Dictionary<string,string>{{"5","Blue paddle"}}});
            await Until("document.getElementById('radioButton').options.length===25");
            await JS("document.getElementById('learngame').click()");
            Send(new{kind="wheelPress",id=virtualId,button=6});
            await Until("document.getElementById('gameButton').value==='6'");
            await JS("document.getElementById('learnradio').click()");
            Send(new{kind="wheelPress",id=virtualId,button=6});
            await Until("document.getElementById('buttonState').textContent.includes('Already assigned')");
            await JS("document.getElementById('learnradio').click()");
            Send(new{kind="wheelPress",id=virtualId,button=18});
            await Until("document.getElementById('radioButton').value==='18'");
            await JS("document.getElementById('close').click()");
            Console.WriteLine("Per-device button list, learning and radio conflict OK");
            await JS("document.getElementById('sound').click()");
            Send(new{kind="wheelPress",id=virtualId,button=6});
            await Task.Delay(350);
            await Until("document.getElementById('micState').textContent.includes('Standby')");
            Send(new{kind="wheelPress",id=virtualId,button=18});
            await Until("document.getElementById('reply').textContent.includes('58.4')",5500);
            Console.WriteLine("Assigned wheel button opened the radio while reserved F1 button stayed silent");
            await JS("document.getElementById('settings').click()");
            await Until("document.getElementById('modal').open");
            if(Environment.GetEnvironmentVariable("PITWALL_TEST_VOICE")=="yes"){
                if(!HasPocket)throw new Exception("Missing built-in voice files");
                string voice=await JS("document.getElementById('voiceName').value");
                if(!voice.Contains("pocket-charles"))throw new Exception(voice);
                var raw=await RenderNatural("Okay, we're one point three behind Le Claire. You're two tenths quicker, so keep doing what you're doing.","charles");
                var sample=Audio.Prepare(raw,90,0,false);
                if(Audio.Prepare(raw,90,5,false).Length>=sample.Length||Audio.Prepare(raw,90,-5,false).Length<=sample.Length)
                    throw new Exception("Speech rate control failed");
                try{Audio.Prepare(new byte[46],80,0,true);throw new Exception("Invalid audio accepted");}
                catch(InvalidDataException){}
                if(BitConverter.ToInt32(sample,40)!=sample.Length-44 ||BitConverter.ToInt32(sample,24)!=24000)throw new Exception("Bad PCM output");
                for(int i=44;i+1<sample.Length;i+=2)if(Math.Abs((int)BitConverter.ToInt16(sample,i))>26000)throw new Exception("Overloaded speech");
                File.WriteAllBytes(Path.Combine(Application.StartupPath,"voice.wav"),sample);
                Console.WriteLine("Charles rendered "+sample.Length+" bytes. Levels and tempo OK");
                await JS("const volumeControl=document.getElementById('volume');volumeControl.value=0;volumeControl.dispatchEvent(new Event('change'));document.getElementById('test').click()");
                await Until("document.getElementById('micState').textContent.includes('Speaking')");
                await Until("document.getElementById('micState').textContent.includes('Standby')",45000);
                if(!(await JS("document.getElementById('voiceSource').textContent")).Contains("Pocket TTS"))
                    throw new Exception(await JS("document.getElementById('voiceSource').textContent"));
                Console.WriteLine("Pocket TTS playback completed at zero volume");
                string clip=ClipPath("check");
                Directory.CreateDirectory(Path.GetDirectoryName(clip));
                try {
                    File.WriteAllBytes(clip,TestSpeech("ask").ToArray());
                    Send(new{kind="clips",clips=Clips});
                    await Until("!document.getElementById('playClip').disabled");
                    await JS("document.getElementById('playClip').click()");
                    await Until("document.getElementById('micState').textContent.includes('Speaking')");
                    await Until("document.getElementById('micState').textContent.includes('Standby')");
                    await Until("document.getElementById('voiceSource').textContent.includes('Pocket TTS')");
                    Console.WriteLine("Local WAV playback completed with a simulated clip");
                }finally{File.Delete(clip);}
            }
            if(Environment.GetEnvironmentVariable("PITWALL_TEST_AI")=="yes"){
                if(!Installed)await JS("document.getElementById('install').click()");
                await Task.Delay(1200); Console.WriteLine(await JS("document.getElementById('aiState').textContent")); await Until("document.getElementById('install').hidden||!document.getElementById('install').disabled",240000); if(!Installed)throw new Exception(await JS("document.getElementById('aiState').textContent"));
                await JS("document.getElementById('close').click();document.getElementById('query').value='How should I practice a new circuit?';document.getElementById('question').requestSubmit()");
                await Until("document.getElementById('radioMeta').textContent.includes('Local AI')",65000);
                string reply=await JS("document.getElementById('reply').textContent");
                Console.WriteLine(reply);
                if(reply.Length<8||reply.Contains("could not")||reply.Contains("unavailable")||reply.Contains("timed out"))throw new Exception("AI error");
            }else await JS("document.getElementById('close').click()");
            await JS("document.getElementById('connection').click();document.getElementById('port').value=31988;document.getElementById('apply').click();document.getElementById('close').click()");
            await Task.Delay(400);
            using(var client=new UdpClient()){
                foreach(var b in new[]{Packet(1,753),Packet(2,1285),Packet(6,1352),Packet(7,1239)}){
                    switch(b[6]){
                        case 1:b[35]=15;b[36]=11;b[32]=53;Put(b,33,5793);break;
                        case 2:b[61]=1;b[62]=14;b[74]=2;break;
                        case 6:Put(b,29,312);break;
                        case 7:BitConverter.GetBytes(42.2f).CopyTo(b,34);break;
                    }
                    client.Send(b,b.Length,"127.0.0.1",31988);
                }
            }
            await Until("document.getElementById('connection').textContent.includes('Live UDP')&&document.getElementById('session').textContent.includes('Monza')&&document.getElementById('dash').textContent.includes('312')");
            await JS("document.getElementById('query').value='fuel';document.getElementById('question').requestSubmit()");
            await Until("document.getElementById('reply').textContent.includes('42.2')");
            Console.WriteLine("UDP and radio OK");
            await JS("document.getElementById('action').value='12';document.getElementById('action').dispatchEvent(new Event('change'));document.getElementById('reply').textContent='waiting for radio'");
            using(var client=new UdpClient()){
                byte[] eventPacket=Packet(3,45);
                Encoding.ASCII.GetBytes("BUTN").CopyTo(eventPacket,29);
                eventPacket[36]=128;
                client.Send(eventPacket,eventPacket.Length,"127.0.0.1",31988);
            }
            await Until("document.getElementById('reply').textContent.includes('42.2')",3500);
            Console.WriteLine("Wheel action and synthesized spoken question OK");
            await Until("document.getElementById('connection').textContent.includes('Signal lost')&&!document.getElementById('dash').textContent.includes('312')");
            Console.WriteLine("Stale data cleared");
            await JS("document.getElementById('mode').value='demo';document.getElementById('mode').dispatchEvent(new Event('change'));document.getElementById('wake').click()");
            await Until("document.getElementById('reply').textContent.includes('58.4')",5500);
            await JS("document.getElementById('wake').click()");
            Console.WriteLine("Synthesized wake phrase and follow-up OK");
            await JS("localStorage.removeItem('settings')");
            Console.WriteLine("PASS");
        }catch(Exception ex){Console.WriteLine(ex);Environment.ExitCode=1;}
        finally{Close();}
    }
    byte[] Packet(byte id,int size){
        var b=new byte[size];Put(b,0,2025);b[5]=1;b[6]=id;b[7]=8;return b;
    }
    void Put(byte[] b,int offset,ushort v){BitConverter.GetBytes(v).CopyTo(b,offset);}
}
class Smoke {
    [STAThread] public static void Main(){Pitwall.RunTests();}
}
