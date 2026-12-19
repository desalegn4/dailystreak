import { useEffect, useRef, useState } from 'react'
import { Camera, CameraOff } from 'lucide-react'
import { apiRequest } from '../lib/api'
const sdkUrl = 'https://cdn.jsdelivr.net/npm/livekit-client@2.15.6/+esm'
function Tile({ track, name, local }) {
  const ref = useRef(null)
  useEffect(() => { const el=ref.current; if (!el || !track) return; track.attach(el); return () => { track.detach(el) } }, [track])
  return <div className="study-camera-tile"><video ref={ref} autoPlay playsInline muted/><span>{name}{local ? ' · You' : ''}</span></div>
}
export default function StudyCamera({ groupId, notify }) {
  const roomRef=useRef(null), generation=useRef(0)
  const [state,setState]=useState('off'), [tiles,setTiles]=useState([]), [error,setError]=useState('')
  const stop=()=>{ generation.current++; const r=roomRef.current; roomRef.current=null; if(r) r.disconnect(); setTiles([]); setState('off') }
  useEffect(()=>()=>{ generation.current++; const r=roomRef.current; roomRef.current=null; if(r) r.disconnect() },[groupId])
  async function start(){
    const attempt=++generation.current; setState('connecting'); setError(''); let room
    try {
      const {token,url}=await apiRequest('/api/groups/camera',{method:'POST',body:{groupId}})
      const sdk=await import(/* @vite-ignore */ sdkUrl)
      if(attempt!==generation.current) return
      room=new sdk.Room({adaptiveStream:true,dynacast:true}); roomRef.current=room
      const update=()=>{
        if(roomRef.current!==room) return
        const next=[]
        for(const p of [room.localParticipant,...room.remoteParticipants.values()]){
          for(const pub of p.videoTrackPublications.values()){
            if(pub.track && !pub.isMuted && pub.source===sdk.Track.Source.Camera)
              next.push({id:p.identity+':'+pub.trackSid,name:p.name||'Member',local:p===room.localParticipant,track:pub.track})
          }
        }
        setTiles(next)
      }
      for(const event of [sdk.RoomEvent.TrackSubscribed,sdk.RoomEvent.TrackUnsubscribed,sdk.RoomEvent.LocalTrackPublished,sdk.RoomEvent.LocalTrackUnpublished,sdk.RoomEvent.TrackMuted,sdk.RoomEvent.TrackUnmuted,sdk.RoomEvent.ParticipantDisconnected]) room.on(event,update)
      room.on(sdk.RoomEvent.Disconnected,()=>{ if(roomRef.current===room){roomRef.current=null;setTiles([]);setState('off');setError('Camera room disconnected.')} })
      await room.connect(url,token)
      if(attempt!==generation.current){room.disconnect();return}
      await room.localParticipant.setCameraEnabled(true)
      if(attempt!==generation.current){room.disconnect();return}
      update();setState('on')
    } catch(err){
      if(room) room.disconnect()
      if(attempt!==generation.current)return
      roomRef.current=null;setTiles([]);setState('off');setError(err.message||'Could not start camera.');notify?.('Could not start camera.')
    }
  }
  return <section className="study-panel study-camera">
    <div className="study-panel-heading"><div><span className="eyebrow">OPTIONAL VIDEO</span><h2 className="font-display">Study camera</h2></div>
    <button type="button" className="button-outline" onClick={state==='off'?start:stop}>{state==='off'?<Camera size={16}/>:<CameraOff size={16}/>} {state==='off'?'Turn camera on':state==='connecting'?'Cancel':'Turn camera off'}</button></div>
    <p className="study-panel-subtitle">Camera is off by default. Turning it on shares live video with camera-room participants in this group. Microphone is not used.</p>
    {error&&<p role="alert">{error}</p>}
    {state==='on'&&<div className="study-camera-grid">{tiles.map(t=><Tile key={t.id} {...t}/>)}</div>}
  </section>
}
