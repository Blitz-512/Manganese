const{contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('manganese',{
newTab:u=>ipcRenderer.invoke('tab:new',u),activateTab:id=>ipcRenderer.invoke('tab:activate',id),closeTab:id=>ipcRenderer.invoke('tab:close',id),
go:s=>ipcRenderer.invoke('nav:go',s),back:()=>ipcRenderer.invoke('nav:back'),forward:()=>ipcRenderer.invoke('nav:forward'),
reload:()=>ipcRenderer.invoke('nav:reload'),home:()=>ipcRenderer.invoke('nav:home'),clear:()=>ipcRenderer.invoke('browser:clear'),
onTabs:f=>ipcRenderer.on('tabs:update',(_,d)=>f(d)),onCount:f=>ipcRenderer.on('privacy:count',(_,n)=>f(n)),onError:f=>ipcRenderer.on('browser:error',(_,m)=>f(m))
});