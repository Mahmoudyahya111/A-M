import json,subprocess,time,urllib.request
from websocket import create_connection
port=9997; prof="/tmp/ht4-prof"
subprocess.run(["rm","-rf",prof])
proc=subprocess.Popen(["google-chrome","--headless=new","--no-sandbox","--disable-gpu","--disable-dev-shm-usage","--hide-scrollbars","--remote-debugging-port=%d"%port,"--user-data-dir="+prof,"--window-size=384,900","about:blank"],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
d=None
for _ in range(200):
    try:
        d=json.load(urllib.request.urlopen("http://127.0.0.1:%d/json/list"%port))
        if d: break
    except Exception: time.sleep(0.1)
pg=[t for t in d if t["type"]=="page"][0]
ws=create_connection(pg["webSocketDebuggerUrl"],timeout=40); mid=[0]
def send(m,p=None):
    mid[0]+=1; ws.send(json.dumps({"id":mid[0],"method":m,"params":p or {}}))
    while True:
        r=json.loads(ws.recv())
        if r.get("id")==mid[0]: return r
def ev(e):
    r=send("Runtime.evaluate",{"expression":e,"returnByValue":True,"awaitPromise":True})
    res=r.get("result",{}).get("result",{})
    return res.get("value", res.get("description"))
send("Runtime.enable");send("Page.enable")
send("Emulation.setDeviceMetricsOverride",{"width":384,"height":900,"deviceScaleFactor":1,"mobile":False})
send("Page.navigate",{"url":"file:///tmp/A-M/holdcart.html"}); time.sleep(1.6)
ev("localStorage.setItem('telegant-cart',JSON.stringify([{color:'white',size:'XXXL',qty:2,price:600,name:'a',image:'New-white.png'},{color:'navy',size:'M',qty:1,price:600,name:'b',image:'New-navy.png'}]))")
send("Page.reload"); time.sleep(3)
def count(): return ev("document.querySelectorAll('.cart-item').length")
r=json.loads(ev("(function(){var e=document.querySelector('.ci-remove');var b=e.getBoundingClientRect();return JSON.stringify({x:Math.round(b.x+b.width/2),y:Math.round(b.y+b.height/2)})})()"))
x,y=r['x'],r['y']
def press(): send("Input.dispatchMouseEvent",{"type":"mousePressed","x":x,"y":y,"button":"left","clickCount":1})
def release(): send("Input.dispatchMouseEvent",{"type":"mouseReleased","x":x,"y":y,"button":"left","clickCount":1})
print("start items:",count())
t0=time.time(); press(); time.sleep(0.15); release(); print("SHORT press (%.0fms) -> items:"%((time.time()-t0)*1000),count())
time.sleep(0.8); print("after settle:",count())
t0=time.time(); press(); time.sleep(0.75); print("mid-hold class:",ev("document.querySelector('.ci-remove')?document.querySelector('.ci-remove').className:'gone'"))
print("FULL hold (%.0fms) -> items:"%((time.time()-t0)*1000),count())
release(); time.sleep(0.3)
print("keyboard-only click:",ev("(function(){var b=document.querySelector('.ci-remove');if(!b)return 'none';b.click();return document.querySelectorAll('.cart-item').length})()"))
ws.close();proc.terminate()
