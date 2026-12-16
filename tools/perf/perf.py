import json,subprocess,time,urllib.request,sys,statistics
from websocket import create_connection
tag=sys.argv[1]; runs=int(sys.argv[2]) if len(sys.argv)>2 else 2
PAGES=(sys.argv[3].split(",") if len(sys.argv)>3 else ["index.html","shop.html","cart.html"])
BASE="https://mahmoudyahya111.github.io/A-M/"
port=9500; prof="/tmp/perf-prof-%s"%tag
subprocess.run(["rm","-rf",prof])
proc=subprocess.Popen(["google-chrome","--headless=new","--no-sandbox","--disable-gpu","--disable-dev-shm-usage",
  "--hide-scrollbars","--remote-debugging-port=%d"%port,"--user-data-dir="+prof,"--window-size=390,844","about:blank"],
  stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
data=None
for _ in range(200):
    try:
        data=json.load(urllib.request.urlopen("http://127.0.0.1:%d/json/list"%port))
        if data: break
    except Exception: time.sleep(0.1)
page=[t for t in data if t["type"]=="page"][0]
ws=create_connection(page["webSocketDebuggerUrl"],timeout=60); mid=[0]
def send(m,p=None):
    mid[0]+=1; ws.send(json.dumps({"id":mid[0],"method":m,"params":p or {}}))
    while True:
        r=json.loads(ws.recv())
        if r.get("id")==mid[0]: return r
def ev(e):
    r=send("Runtime.evaluate",{"expression":e,"returnByValue":True,"awaitPromise":True})
    return r.get("result",{}).get("result",{}).get("value")
send("Page.enable");send("Runtime.enable");send("Network.enable")
send("Network.setCacheDisabled",{"cacheDisabled":True})
send("Network.emulateNetworkConditions",{"offline":False,"latency":150,"downloadThroughput":209715,"uploadThroughput":96000})
send("Emulation.setCPUThrottlingRate",{"rate":4})
send("Emulation.setDeviceMetricsOverride",{"width":390,"height":844,"deviceScaleFactor":2,"mobile":True})
send("Page.addScriptToEvaluateOnNewDocument",{"source":"""
window.__lt=[];window.__cls=0;window.__lcp=0;
try{new PerformanceObserver(function(l){l.getEntries().forEach(function(e){window.__lt.push(e.duration)})}).observe({type:'longtask',buffered:true})}catch(e){}
try{new PerformanceObserver(function(l){l.getEntries().forEach(function(e){if(!e.hadRecentInput)window.__cls+=e.value})}).observe({type:'layout-shift',buffered:true})}catch(e){}
try{new PerformanceObserver(function(l){var e=l.getEntries();window.__lcp=e[e.length-1].startTime}).observe({type:'largest-contentful-paint',buffered:true})}catch(e){}
"""})
COLLECT="""(function(){
 var n=performance.getEntriesByType('navigation')[0]||{},p=performance.getEntriesByType('paint'),
     fcp=(p.find(function(x){return x.name==='first-contentful-paint'})||{}).startTime||null,
     res=performance.getEntriesByType('resource'),bytes=0,req=0;
 res.forEach(function(r){bytes+=(r.transferSize||0);req++;});
 var lt=window.__lt||[],sum=0;lt.forEach(function(d){sum+=d});
 return {ttfb:Math.round(n.responseStart||0),dcl:Math.round(n.domContentLoadedEventEnd||0),load:Math.round(n.loadEventEnd||0),
   fcp:fcp?Math.round(fcp):null,lcp:window.__lcp?Math.round(window.__lcp):null,cls:Math.round((window.__cls||0)*1000)/1000,
   longtasks:lt.length,longtask_ms:Math.round(sum),requests:req,kb:Math.round(bytes/1024)};
})()"""
INTERACT="""(function(){return new Promise(function(res){
 var b=document.querySelector('.icon-btn')||document.querySelector('button')||document.querySelector('a');
 if(!b)return res({err:'no button'});
 var t0=performance.now(),lt0=(window.__lt||[]).length;
 b.click();
 requestAnimationFrame(function(){requestAnimationFrame(function(){
   var lt=(window.__lt||[]).slice(lt0).reduce(function(a,x){return a+x},0);
   res({ms:Math.round((performance.now()-t0)*10)/10,longtask_ms:Math.round(lt)});
 });});
})})()"""
out={}
for pg in PAGES:
    rows=[]
    for i in range(runs):
        send("Page.navigate",{"url":BASE+pg+"?perf="+tag+str(i)+str(int(time.time()%1000))})
        time.sleep(4.5)
        m=ev(COLLECT)
        it=ev(INTERACT)
        time.sleep(0.4)
        if m: m.update({"click_ms":(it or {}).get("ms"),"click_longtask_ms":(it or {}).get("longtask_ms")})
        rows.append(m)
    out[pg]=rows
ws.close();proc.terminate()
print(json.dumps(out))
med={}
for pg,rows in out.items():
    ok=[r for r in rows if r and 'load' in r]
    med[pg]={k:round(statistics.median([r[k] for r in ok if r.get(k) is not None]),1) for k in ('ttfb','dcl','load','fcp','lcp','cls','longtasks','longtask_ms','requests','kb','click_ms')}
print("MEDIAN", json.dumps(med,indent=1))
