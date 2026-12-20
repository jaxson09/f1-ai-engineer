using System;
using System.IO;
using System.Diagnostics;
using System.Threading.Tasks;
using System.Text;
using System.Linq;
using System.Text.RegularExpressions;
using System.Windows.Forms;

partial class Pitwall {
    static readonly string[] Profiles = {"charles", "mary", "alba"};
    static readonly string[] CallNames = {"check", "yellow", "safety", "virtual", "invalid", "valid", "drs"};
    string Voices { get { return Path.Combine(Application.StartupPath, "Voices"); } }
    bool HasPocket { get {
        return new[]{"pocket-tts.exe","model.safetensors","tokenizer.json","pocket.yaml"}
            .Concat(Profiles.Select(v=>v+".safetensors")).All(f=>File.Exists(Path.Combine(Voices,f)));
    }}
    string ClipPath(string name) {
        if (!CallNames.Contains(name)) throw new InvalidDataException("Unknown radio call.");
#if SIMULATED_SPEECH
        var root=Application.StartupPath;
#else
        var root=home;
#endif
        return Path.Combine(root,"Recordings",name+".wav");
    }
    string[] Clips {get {return CallNames.Where(k=>File.Exists(ClipPath(k))).ToArray();}}
    void ChooseClip(string name) {
        try {
            string dst=ClipPath(name);
            using(var dlg=new OpenFileDialog {Title="Choose your recorded call",Filter="PCM WAV audio|*.wav",Multiselect=false}){
                if (dlg.ShowDialog(this)!=DialogResult.OK) return;
                if (new FileInfo(dlg.FileName).Length>8000000) throw new InvalidDataException("Choose a WAV file under 8 MB.");
                byte[] data=File.ReadAllBytes(dlg.FileName);
                Audio.Prepare(data,100,0,true);
                Directory.CreateDirectory(Path.GetDirectoryName(dst));
                File.WriteAllBytes(dst,data);
                Send(new{kind="clips",clips=Clips});
            }
        } catch(Exception e) {Send(new{kind="clipError",message=e.Message});}
    }
    async Task<byte[]> RenderNatural(string line, string voice) {
        if (!Profiles.Contains(voice) || !HasPocket) throw new IOException("Extract the full ZIP including the Voices folder.");
        line=Regex.Replace(line.Replace('’','\''),@"[^\p{L}\p{N} ,.'?!]"," ").Trim();
        if(line.Length==0 || line.Length>2500) throw new InvalidDataException("Invalid radio message length.");
        string key="pocket-"+voice+"-"+line;
        if(cache.ContainsKey(key))return cache[key];
        string path=Path.Combine(home,"radio-"+Guid.NewGuid().ToString("N")+".wav");
        string args="generate --quiet --config pocket.yaml --temperature 0.28 --frames-after-eos 6 --voice "+voice+".safetensors --output-path \""+path+"\" --text \""+line+"\"";
        var info = new ProcessStartInfo(Path.Combine(Voices,"pocket-tts.exe"),args) {
            WorkingDirectory=Voices, UseShellExecute=false, CreateNoWindow=true,
            RedirectStandardOutput=true, RedirectStandardError=true
        };
        info.EnvironmentVariables["HF_HUB_OFFLINE"]="1";
        Process proc=null;
        try {
            using(proc=rendering=Process.Start(info)) {
                proc.BeginErrorReadLine();
                proc.BeginOutputReadLine();
                if(!await Task.Run(()=>proc.WaitForExit(20000))) {
                    proc.Kill();
                    throw new IOException("Voice generation timed out.");
                }
                if(proc.ExitCode!=0 || !File.Exists(path)) throw new IOException("Voice unavailable. Check the Voices folder and CPU support.");
                byte[] data=File.ReadAllBytes(path);
                if(cache.Count>=16)cache.Clear();
                cache[key]=data;
                return data;
            }
        } finally {
            if(rendering==proc)rendering=null;
            try{File.Delete(path);}catch(IOException){}
        }
    }
}

// Accept only short, uncompressed PCM16 WAVs. Rebuild the header so tags and
// embedded metadata are never interpreted as samples by the playback device.
static class Audio {
    static bool Tag(byte[] bytes,int start,string expected){
        return Encoding.ASCII.GetString(bytes,start,4)==expected;
    }
    public static byte[] Prepare(byte[] raw,int volume,int rate,bool recorded){
        if(raw.Length<44 || !Tag(raw,0,"RIFF") || !Tag(raw,8,"WAVE"))
            throw new InvalidDataException("Choose a 16-bit PCM WAV recording.");
        int hz=0,channels=0,start=0,length=0;
        for(int pos=12;pos<=raw.Length-8;){
            int size=BitConverter.ToInt32(raw,pos+4);
            if(size<0 || size>raw.Length-pos-8)throw new InvalidDataException("Invalid WAV length.");
            if(Tag(raw,pos,"fmt ") && size>=16 && BitConverter.ToUInt16(raw,pos+8)==1 && BitConverter.ToUInt16(raw,pos+22)==16){
                channels=BitConverter.ToUInt16(raw,pos+10);
                hz=BitConverter.ToInt32(raw,pos+12);
            }
            if(Tag(raw,pos,"data")){start=pos+8;length=size;}
            pos+=8+size+(size&1);
        }
        if(hz<8000 || hz>48000 || (channels!=1 && channels!=2) || length<1000 || length%(2*channels)!=0)
            throw new InvalidDataException("Use 16-bit PCM WAV, mono or stereo, 8 to 48 kHz.");
        int count=length/(2*channels);
        if(count>hz*(recorded?20:100))throw new InvalidDataException("Use a short recording, at most 20 seconds.");
        double[] samples=new double[count];
        double peak=0, prev=0,hp=0,lp=0;
        double high=Math.Exp(-2*Math.PI*55/hz);
        double low=Math.Exp(-2*Math.PI*7200/hz);
        for(int i=0; i<count; i++){
            int ix=start+i*channels*2;
            double x=BitConverter.ToInt16(raw,ix);
            if(channels==2)x=(x+BitConverter.ToInt16(raw,ix+2))*.5;
            // Light rumble and high-frequency roll-off. No added hiss or distortion.
            hp=high*(hp+x-prev); prev=x;
            lp=x=recorded?x:lp*low+hp*(1-low);
            samples[i]=x;
            peak=Math.Max(peak,Math.Abs(x));
        }
        if(peak<8)throw new InvalidDataException("No audible speech in this clip.");
        // Keep a little room for consonants, fade edges and leave 2 dB headroom.
        double gain=Math.Min(1.45,26000/peak)*Math.Max(0,Math.Min(volume,100))/100.0;
        int fade=Math.Min(count/4,hz/125);
        if(!recorded && rate!=0)samples=Tempo(samples,hz,1+Math.Max(-5,Math.Min(5,rate))*.045);
        int pad=hz/50;
        var dst=new byte[44+(samples.Length+pad*2)*2];
        using(var w=new BinaryWriter(new MemoryStream(dst))){
            w.Write(Encoding.ASCII.GetBytes("RIFF"));w.Write(dst.Length-8);
            w.Write(Encoding.ASCII.GetBytes("WAVEfmt "));w.Write(16);w.Write((short)1);w.Write((short)1);
            w.Write(hz);w.Write(hz*2);w.Write((short)2);w.Write((short)16);
            w.Write(Encoding.ASCII.GetBytes("data"));w.Write(dst.Length-44);
            w.BaseStream.Position+=pad*2;
            for(int i=0; i<samples.Length; i++){
                double ramp=Math.Min(fade,Math.Min(i,samples.Length-1-i))/(double)fade;
                w.Write((short)(samples[i]*gain*ramp));
            }
        }
        return dst;
    }
    // Overlap nearby, correlated waveform segments to change pace without
    // pitching the engineer down or up. Default playback bypasses this step.
    static double[] Tempo(double[] x,int hz,double speed){
        int hop=hz/40, overlap=hz/100, radius=hz/140;
        if(x.Length<4*hop)return x;
        var y=new double[(int)(x.Length/speed)+4*hop];
        Array.Copy(x,y,hop+overlap);
        int written=hop, src=hop;
        while(true){
            int centre=(int)(written*speed);
            if(centre+radius+hop+overlap>=x.Length)break;
            double best=double.NegativeInfinity;
            for(int k=centre-radius;k<=centre+radius;k+=2){
                double dot=0,power=1;
                for(int j=0;j<overlap;j+=4){
                    dot+=y[written+j]*x[k+j];power+=x[k+j]*x[k+j];
                }
                double score=dot/Math.Sqrt(power);
                if(score>best){src=k;best=score;}
            }
            for(int j=0;j<overlap;j++)y[written+j]+=(x[src+j]-y[written+j])*j/overlap;
            Array.Copy(x,src+overlap,y,written+overlap,hop);
            written+=hop;src+=hop;
        }
        Array.Copy(x,src,y,written,x.Length-src);
        Array.Resize(ref y,written+x.Length-src);
        return y;
    }
}
