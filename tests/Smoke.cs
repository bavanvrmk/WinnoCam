using System;
using System.Threading.Tasks;
using System.IO;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;

sealed partial class MainWindow
{
    static readonly string Log = Path.Combine(Application.StartupPath, "smoke.log");
    void TestFailure(Exception error)
    {
        File.AppendAllText(Log, "FAIL " + error.ToString());
        Environment.ExitCode = 1;
        Close();
    }
    async Task Check(string code)
    {
        var result = await Web.ExecuteScriptAsync(code);
        File.AppendAllText(Log, code + " => " + result + "\n");
        if (result != "true") throw new Exception(code + " failed");
    }
    async Task SavePreview(string name)
    {
        await Task.Delay(500);
        using (var output = File.Create(Path.Combine(Application.StartupPath, name + ".png")))
            await Web.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png, output);
    }
    async Task Smoke()
    {
        try {
            File.WriteAllText(Log, "Start\n");
            timer.Stop();
            await Check("meter.unavailable(); focused=true;render();!!document.querySelector('h1').textContent");
            await Check("document.querySelector('#site').innerText==='Made with ❤️ by bavanvrmk' && document.querySelector('#original').textContent.includes('Cody Collier')");
            await Check("const boundsOf = id => document.querySelector(id).getBoundingClientRect(); document.querySelector('#upstream').innerText==='Based on nocamera by Cody Collier' && boundsOf('#upstream').top > boundsOf('#site').bottom && boundsOf('#upstream').bottom < innerHeight");
            await SavePreview("start");
            await Check("Sound.on=false;document.querySelector('#help').click();overlay==='how'");
            await SavePreview("how");
            await Check("commands.licenses();true");
            await Task.Delay(250);
            await Check("document.querySelector('#notices').open && ['Cody Collier','bavanvrmk','WebView2-LICENSE.txt','WebView2-NOTICE.txt'].every(t=>document.querySelector('#notices pre').textContent.includes(t))");
            await Check("document.querySelector('#notices').close();true");
            await Check("closePage();document.querySelector('#screen').click();busy==='desktop'");
            await Task.Delay(400);
            await Check("let frames=0;requestAnimationFrame(function count(){frames++;if(busy==='pour')requestAnimationFrame(count)});busy==='pour'");
            await SavePreview("pour");
            await Task.Delay(950);
            await Check("chip.hex==='#D42E3F' && document.querySelector('#toast').textContent.includes('#D42E3F')");
            await SavePreview("result");
            await Check("boundsOf('#result').bottom < boundsOf('#credit').top");
            await Check("frames>5");
            await Check("commands.format();display(chip)==='rgb 212 46 63'");
            await Check("commands.format();display(chip).startsWith('oklch(')");
            await Check("commands.format();for(const hex of ['#55977E','#FFBE45','#271D39']) picks.push({hex,n:++serial}); page('deck');document.querySelectorAll('.card').length===4");
            await SavePreview("deck");
            await Check("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Delete'}));picks.length===3");
            await Check("closePage(); const testCanvas=document.createElement('canvas'); testCanvas.width=320;testCanvas.height=240; const ctx=testCanvas.getContext('2d');ctx.fillStyle='#2167cc';ctx.fillRect(0,0,320,240);testCanvas.toBlob(photo);true");
            await Task.Delay(400);
            await Check("overlay==='photo' && samplePhoto()==='#2167CC'");
            await Check("document.querySelector('#picture').click();busy==='pour'");
            await Task.Delay(1450);
            await Check("chip.hex==='#2167CC' && chip.source==='image'");
            await Check("navigator.mediaDevices.getUserMedia=async()=>testCanvas.captureStream(30);const repaint=setInterval(()=>ctx.fillRect(0,0,320,240),33);document.querySelector('#camera').click();meter.opening");
            await Task.Delay(1200);
            await Check("meter.mode==='camera' && !!meter.stream");
            await SavePreview("camera");
            await Check("meter.scan();busy==='scan'");
            await Task.Delay(3700);
            await Check("clearInterval(repaint);chip.source==='camera' && !meter.stream && !busy");
            await Check("commands.eye();sliders[0].value=180;sliders[1].value=100;sliders[2].value=50;matchColor()==='#00FFFF'");
            await SavePreview("match");
            await Check("commands.useMatch();busy==='pour'");
            await Task.Delay(1450);
            await Check("chip.source==='eye' && chip.hex==='#00FFFF'");
            await Check("meter.sensor({x:0,y:0,lux:50,age:0});meter.mode==='lux' && meter.needsWhite");
            await Check("meter.sensor({x:.32,y:.34,lux:50,age:0});meter.mode==='xyz'");
            await Check("meter.scan();back();!busy && !meter.run");
            await Check("meter.scan(); const sim=setInterval(()=>meter.sensor({x:.3127,y:.329,lux:meter.run?.step===1?2:100,age:0}),40);busy==='scan'");
            await Task.Delay(3600);
            await Check("clearInterval(sim);chip.source==='xyz' && !busy");
            await Check("meter.scan();deactivate();!busy && !meter.run");
            File.AppendAllText(Log,"PASS\n");
            Close();
        } catch (Exception ex) { TestFailure(ex); }
    }
}
