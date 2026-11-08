import {useEffect,useState} from 'react';
export default function DeploymentBanner(){
 const [trial,setTrial]=useState(false);
 useEffect(()=>{fetch('/api/deployment').then(r=>r.ok?r.json():null).then((d:any)=>setTrial(d?.ephemeral===true)).catch(()=>{});},[]);
 return trial?<div className="t-alert" role="status">免费云端试运行：实例休眠、重启或重新部署可能清空这里的策略与模拟交易记录。请及时在“数据与备份”导出；本机原有记录不受影响。此环境不是永久云数据库。</div>:null;
}

