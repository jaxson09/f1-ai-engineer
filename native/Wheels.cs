using System;
using System.Collections.Generic;
using System.Linq;
using SharpDX.DirectInput;

// Non-exclusive polling lets the game keep control of the wheel and force feedback.
partial class Pitwall {
    DirectInput direct;
    Joystick wheel;
    Guid selected;
    bool[] previous;
    string lastInventory;
    DateTime scan;
    void DropWheel(){
        if(wheel!=null){
            try{wheel.Unacquire();}catch{}
            wheel.Dispose();
            wheel=null;
        }
        previous=null;
    }
    void SelectWheel(string id){
        DropWheel();
        Guid.TryParse(id,out selected);
        scan=DateTime.MinValue;
        lastInventory=null;
    }
    void PollWheel(){
        try{
            if(DateTime.UtcNow>=scan){
                scan=DateTime.UtcNow.AddSeconds(2);
                if(direct==null)direct=new DirectInput();
                var devices=direct.GetDevices(DeviceClass.GameControl,DeviceEnumerationFlags.AttachedOnly);
                var list=devices.Select(d=>new{id=d.InstanceGuid.ToString(),name=d.ProductName,kind=d.Type.ToString()}).ToArray();
                if(wheel!=null&&!devices.Any(d=>d.InstanceGuid==selected))DropWheel();
                var inventory=json.Serialize(list);
                if(lastInventory!=inventory){
                    lastInventory=inventory;
                    Send(new{kind="devices",devices=list});
                }
                if(wheel==null&&selected!=Guid.Empty&&devices.Any(d=>d.InstanceGuid==selected)){
                    wheel=new Joystick(direct,selected);
                    wheel.SetCooperativeLevel(Handle,CooperativeLevel.Background|CooperativeLevel.NonExclusive);
                    wheel.Acquire();
                    var labels=new Dictionary<string,string>();
                    foreach(var b in wheel.GetObjects(DeviceObjectTypeFlags.Button)){
                        int n=b.ObjectId.InstanceNumber;
                        if(n>=0&&n<128&&!String.IsNullOrWhiteSpace(b.Name))labels[n.ToString()]=b.Name;
                    }
                    Send(new{kind="wheelReady",id=selected.ToString(),buttons=Math.Min(128,wheel.Capabilities.ButtonCount),labels});
                }
            }
            if(wheel==null)return;
            wheel.Poll();
            var buttons=wheel.GetCurrentState().Buttons;
            if(previous!=null){
                for(int n=0;n<Math.Min(previous.Length,buttons.Length);n++){
                    if(buttons[n]&&!previous[n])Send(new{kind="wheelPress",id=selected.ToString(),button=n+1});
                }
            }
            previous=buttons;
        }catch(Exception ex){
            DropWheel();
            if(lastInventory!="unavailable"){
                Send(new{kind="wheelError",message=ex.Message});
                lastInventory="unavailable";
            }
            scan=DateTime.UtcNow.AddSeconds(3);
        }
    }
}
