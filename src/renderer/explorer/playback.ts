import { useEffect, useRef, useState } from 'react';

/** A single sequential playback chain. The service owns transitions and completion.
 * No timer, animation frame, or observer is retained when paused or unmounted.
 */
export function usePlayback({step,canStep}:{step:()=>Promise<boolean>;canStep:boolean}){
  const [playing,setPlaying]=useState(false),[speed,setSpeed]=useState(600);
  const target=useRef<HTMLDivElement>(null);
  const latest=useRef({step,canStep});latest.current={step,canStep};
  const inFlight=useRef(false);
  useEffect(()=>{
    if(!playing)return;
    const node=target.current;
    let live=true,timer:ReturnType<typeof setTimeout>|undefined;
    const visible=()=>{if(!node||document.hidden||!node.isConnected)return false;const r=node.getBoundingClientRect();return r.width>0&&r.height>0&&r.bottom>0&&r.top<innerHeight&&r.right>0&&r.left<innerWidth;};
    const pause=()=>{if(live)setPlaying(false);};
    const stop=()=>{if(timer!==undefined)clearTimeout(timer);timer=undefined;pause();};
    const observer=new IntersectionObserver(entries=>{if(entries.some(e=>!e.isIntersecting))stop();});
    if(node)observer.observe(node);
    const visibility=()=>{if(document.hidden)stop();};
    document.addEventListener('visibilitychange',visibility);
    const tick=async()=>{
      if(!live||!visible()||!latest.current.canStep){pause();return;}
      if(inFlight.current){pause();return;}
      inFlight.current=true;
      let advanced=false;
      try{advanced=await latest.current.step();}catch{advanced=false;}finally{inFlight.current=false;}
      if(!live)return;
      if(!advanced||!latest.current.canStep||!visible()){pause();return;}
      timer=setTimeout(()=>void tick(),speed);
    };
    timer=setTimeout(()=>void tick(),speed);
    return()=>{live=false;if(timer!==undefined)clearTimeout(timer);observer.disconnect();document.removeEventListener('visibilitychange',visibility);};
  },[playing,speed]);
  return {target,playing,speed,setSpeed,play:()=>{if(canStep&&!inFlight.current)setPlaying(true);},pause:()=>setPlaying(false)};
}
