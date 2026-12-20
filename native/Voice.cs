using System;
using System.IO;
using System.Linq;
using System.Text;
using System.Diagnostics;
using System.Threading.Tasks;
using System.Media;
using System.Globalization;
using System.Collections.Generic;
using System.Speech.Synthesis;
using System.Text.RegularExpressions;

partial class Pitwall {
    const string TtsRuntime="sherpa-onnx-v1.12.23-win-x64-shared-MT-Release";
    const string TtsModel="kokoro-int8-multi-lang-v1_0";
    const string TtsRuntimeHash="a7be791583eed50470b6ddfa1ce41762bda7d7084094bb8d0c3ab49a1157da6d";
    const string TtsModelHash="72c347230107ef8a31098ec4d468a605244beef5f1ed00db97efa13518800653";
    string VoiceDir {get{return Path.Combine(home,"Radio-Kokoro-1");}}
    string NeuralExe {get{return Path.Combine(VoiceDir,TtsRuntime,"bin","sherpa-onnx-offline-tts.exe");}}
    bool HasVoice {get{return File.Exists(NeuralExe)&&File.Exists(Path.Combine(VoiceDir,TtsModel,"voices.bin"));}}
    bool voiceInstall;
    Process rendering;
    int generation;
    SoundPlayer player;
    readonly Dictionary<string,byte[]> cache=new Dictionary<string,byte[]>();

    static void ExtractVoice(string archive,string dir){
        var options=new ProcessStartInfo(Path.Combine(Environment.SystemDirectory,"tar.exe"),"-xf \""+archive+"\""){
            WorkingDirectory=dir,CreateNoWindow=true,UseShellExecute=false
        };
        using(var proc=Process.Start(options)){
            if(!proc.WaitForExit(120000)){proc.Kill();throw new IOException("Voice extraction timed out.");}
            if(proc.ExitCode!=0)throw new IOException("Cannot extract the voice pack. Check available disk space.");
        }
        File.Delete(archive);
    }
    async void InstallVoice(){
        if(voiceInstall||HasVoice)return;
        voiceInstall=true;
        string dir=Path.Combine(home,Guid.NewGuid().ToString("N"));
        try{
            Directory.CreateDirectory(dir);
            string archive=Path.Combine(dir,"part.tar.bz2");
            foreach(string file in new[]{TtsRuntime,TtsModel}){
                bool first=file==TtsRuntime;
                string url="https://github.com/k2-fsa/sherpa-onnx/releases/download/"+(first?"v1.12.23/":"tts-models/")+file+".tar.bz2";
                await Download(url,archive,first?TtsRuntimeHash:TtsModelHash,first?"Voice runtime":"Voice model");
                Send(new{kind="voiceProgress",message="Unpacking verified files..."});
                await Task.Run(()=>ExtractVoice(archive,dir));
            }
            Directory.Move(dir,VoiceDir);
            Send(new{kind="voiceInstalled"});
        }catch(Exception ex){
            Send(new{kind="voiceInstallError",message=ex.Message});
            if(Directory.Exists(dir))try{Directory.Delete(dir,true);}catch(IOException){}
        }finally{voiceInstall=false;}
    }
    void Silence(){
        generation++;
        if(rendering!=null)try{rendering.Kill();}catch{}
        if(player!=null){player.Stop();player=null;}
        speaking=null;
        if(speaker!=null)speaker.SpeakAsyncCancelAll();
    }
    async Task<byte[]> Generate(string line,int sid,int rate){
        // Only speech text enters the child process. Strip command-line punctuation and keep it a single quoted argument.
        line=Regex.Replace(line,@"[^\p{L}\p{N} ,.'?!]"," ").Trim();
        if(line.Length==0)throw new InvalidDataException("Empty speech input");
        string key=sid+"-"+rate+"-"+line;
        if(cache.ContainsKey(key))return cache[key];
        string wav=Guid.NewGuid().ToString("N")+".wav";
        string folder=Path.Combine(VoiceDir,TtsModel);
        string path=Path.Combine(folder,wav);
        string duration=(1.0-rate*.052).ToString("0.000",CultureInfo.InvariantCulture);
        string args="--kokoro-model=model.int8.onnx --kokoro-voices=voices.bin --kokoro-tokens=tokens.txt --kokoro-data-dir=espeak-ng-data --kokoro-lexicon=lexicon-gb-en.txt --kokoro-lang=en --num-threads=4 --sid="+sid+" --kokoro-length-scale="+duration+" --output-filename="+wav+" \""+line+"\"";
        try{
            var info=new ProcessStartInfo(NeuralExe,args){WorkingDirectory=folder,UseShellExecute=false,CreateNoWindow=true,RedirectStandardOutput=true,RedirectStandardError=true};
            using(var proc=rendering=Process.Start(info)){
                proc.BeginErrorReadLine();proc.BeginOutputReadLine();
                if(!await Task.Run(()=>proc.WaitForExit(30000))){
                    proc.Kill();throw new IOException("Voice synthesis timed out.");
                }
                if(rendering==proc)rendering=null;
                if(proc.ExitCode!=0||!File.Exists(path))throw new IOException("Neural voice could not render.");
                byte[] data=File.ReadAllBytes(path);
                if(data.Length<1024||Encoding.ASCII.GetString(data,36,4)!="data")throw new IOException("Invalid voice audio.");
                if(cache.Count>=12)cache.Clear();
                cache[key]=data;
                return data;
            }
        }finally{try{File.Delete(path);}catch(IOException){}}
    }
    async void Say(Dictionary<string,string> m){
        Silence();
        if(m["text"]=="")return;
        int id=generation;
        string voice=m["voice"],text=m["text"];
        int rate=int.Parse(m["rate"]),volume=int.Parse(m["volume"]);
        string clip;
        bool recorded=m.TryGetValue("clip",out clip)&&CallNames.Contains(clip)&&File.Exists(ClipPath(clip));
        bool natural=voice.StartsWith("pocket-");
        if(recorded||natural||(voice.StartsWith("kokoro-")&&HasVoice)){
            try{
                byte[] raw;
                if(recorded)raw=File.ReadAllBytes(ClipPath(clip));
                else if(natural)raw=await RenderNatural(text,voice.Substring(7));
                else raw=await Generate(text,int.Parse(voice.Substring(7)),rate);
                if(id!=generation)return;
                byte[] data=Audio.Prepare(raw,volume,natural?rate:0,recorded);
                using(var stream=new MemoryStream(data))
                using(var sound=new SoundPlayer(stream)){
                    player=sound;
                    await Task.Run(()=>sound.PlaySync());
                    if(id!=generation)return;
                    player=null;
                }
                Send(new{kind="spoken"});
                return;
            }catch(Exception ex){
                if(id!=generation)return;
                player=null;
                if(recorded||natural){
                    Send(new{kind="audioIssue",message=ex.Message});
                    Send(new{kind="spoken"});
                    return;
                }
                Send(new{kind="voiceFallback",message=ex.Message});
            }
        }
        try{
            if(speaker==null)throw new Exception("No Windows speech output available.");
            speaker.SelectVoice(voice!=""&&!voice.StartsWith("kokoro-")?voice:systemVoice);
            speaker.Rate=rate;speaker.Volume=volume;
            speaking=new Prompt(text);
            speaker.SpeakCompleted-=FinishSpeech;
            speaker.SpeakCompleted+=FinishSpeech;
            speaker.SpeakAsync(speaking);
        }catch(Exception ex){Send(new{kind="voiceFallback",message=ex.Message});Send(new{kind="spoken"});}
    }
    string systemVoice;
}
