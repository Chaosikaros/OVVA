// Both Pages and the LAN server expose only these distribution files. Private
// results, future downloads in examples/, test outputs and TLS keys stay local.
export const publicFiles = [
  'index.html','mark.svg','style.css','data/study3.json',
  ...['app','boxplot','card-fit','charts','history','history-export','platform','protocol','render-scale',
    'report','simulator','unity-card','xr'].map(name=>'src/'+name+'.js'),
  ...['iwer-2.9.2.js','LICENSE.txt','Apache-2.0.txt','NOTICE.txt'].map(name=>'vendor/iwer/'+name),
  ...['jszip-3.10.1.min.js','LICENSE.txt','pako-LICENSE.txt'].map(name=>'vendor/jszip/'+name),
  ...['accuracy-curves.png','report.png','session.json','stereo-finish.png','stereo-fit.png',
    'trials.csv'].map(name=>'examples/iwer-quest3/'+name),
  ...['chapters.json','index.html','report.png','result-card-en.png','result-card.png','session.json',
    'stereo-result.png','trials.csv','walkthrough.mp4'].map(name=>'examples/recorded-demo/'+name)
];
