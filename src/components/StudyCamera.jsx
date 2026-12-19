import { useEffect, useRef, useState } from 'react'
import { Camera, CameraOff, Maximize2, Minimize2, SwitchCamera } from 'lucide-react'
import { apiRequest } from '../lib/api'
const sdkUrl = 'https://cdn.jsdelivr.net/npm/livekit-client@2.15.6/+esm'

export function CameraVideo({ track, local }) {
  const ref = useRef(null)
  useEffect(() => {
    const el = ref.current
    if (!el || !track) return
    track.attach(el)
    return () => { track.detach(el) }
  }, [track])
  return <video ref={ref} className={'study-live-video' + (local ? ' is-local' : '')} autoPlay playsInline muted />
}

export default function StudyCamera({ groupId, notify, children }) {
  const roomRef = useRef(null), generation = useRef(0), previewRef = useRef(null), streamRef = useRef(null)
  const [state,setState] = useState('off'), [tracks,setTracks] = useState({}), [error,setError] = useState('')
  const [facing,setFacing] = useState('user'), [expanded,setExpanded] = useState(false)
  const clearPreview = () => { streamRef.current?.getTracks().forEach(t=>t.stop()); streamRef.current=null }
  const stop = () => {
    generation.current++; clearPreview()
    const room=roomRef.current
    if(room?.localParticipant) room.localParticipant.setCameraEnabled(false).catch(()=>{})
    setState('off'); setError(''); setExpanded(false)
  }
  useEffect(()=>{
    let cancelled=false, room
    async function connect(){
      try {
        const {token,url}=await apiRequest('/api/groups/camera',{method:'POST',body:{groupId}})
        const sdk=await import(/* @vite-ignore */ sdkUrl)
        if(cancelled)return
        room=new sdk.Room({adaptiveStream:true,dynacast:true}); roomRef.current=room
        const update=()=>{
          if(cancelled||roomRef.current!==room)return
          const next={}
          for(const p of [room.localParticipant,...room.remoteParticipants.values()]){
            for(const pub of p.videoTrackPublications.values()){
              if(pub.track && !pub.isMuted && pub.source===sdk.Track.Source.Camera)
                next[p.identity]={track:pub.track,local:p===room.localParticipant}
            }
          }
          setTracks(next)
        }
        for(const event of [sdk.RoomEvent.TrackSubscribed,sdk.RoomEvent.TrackUnsubscribed,sdk.RoomEvent.LocalTrackPublished,sdk.RoomEvent.LocalTrackUnpublished,sdk.RoomEvent.TrackMuted,sdk.RoomEvent.TrackUnmuted,sdk.RoomEvent.ParticipantDisconnected]) room.on(event,update)
        room.on(sdk.RoomEvent.Disconnected,()=>{if(!cancelled&&roomRef.current===room){roomRef.current=null;setTracks({});setState('off');setError('Video room disconnected. Reopen the study room to reconnect.')}})
        await room.connect(url,token)
        if(cancelled){room.disconnect();return}
        update()
      } catch(err){if(!cancelled){roomRef.current=null;setError('Video room unavailable. Reopen the study room to retry.')}}
    }
    connect()
    return ()=>{cancelled=true;generation.current++;clearPreview();roomRef.current=null;if(room)room.disconnect()}
  },[groupId])
  useEffect(()=>{ if(state==='preview' && previewRef.current && streamRef.current) previewRef.current.srcObject=streamRef.current },[state,facing])
  async function preview(direction=facing) {
    const attempt=++generation.current
    clearPreview(); setState('opening'); setError('')
    try {
      if(!navigator.mediaDevices?.getUserMedia) throw new Error('Camera requires a supported browser and HTTPS.')
      const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:direction}},audio:false})
      if(attempt!==generation.current){stream.getTracks().forEach(t=>t.stop());return}
      streamRef.current=stream; setFacing(direction); setState('preview')
    } catch(err) {
      if(attempt!==generation.current)return
      setState('off'); setError(err.name==='NotAllowedError'?'Camera permission was denied. Allow camera access in your browser settings.':err.message||'Could not open camera.')
    }
  }
  async function share() {
    const room=roomRef.current
    if(!room || room.state!=='connected'){setError('Video room is not connected yet. Please try again.');return}
    const attempt=++generation.current; setState('connecting'); setError(''); clearPreview()
    try {
      await room.localParticipant.setCameraEnabled(true,{facingMode:facing})
      if(attempt!==generation.current){await room.localParticipant.setCameraEnabled(false);return}
      setState('on')
    } catch(err){
      if(attempt!==generation.current)return
      setState('off');setError(err.message||'Could not share camera.');notify?.('Could not start camera.')
    }
  }
  return <section className={'study-panel study-gallery'+(expanded?' study-gallery-expanded':'')}>
    <div className="study-panel-heading"><div><span className="eyebrow">TOGETHER, IN FOCUS</span><h2 className="font-display">Live study room</h2></div></div>
    <p className="study-panel-subtitle">Study together at your own pace. Camera sharing is optional.</p>
    <div className="study-gallery-controls">
      <button type="button" className="button-outline" onClick={state==='off'?()=>preview():stop}>
        {state==='off'?<Camera size={18}/>:<CameraOff size={18}/>}
        {state==='off'?'Turn camera on':state==='on'?'Turn camera off':'Cancel camera'}
      </button>
      <button type="button" className="button-outline" onClick={()=>setExpanded(v=>!v)} aria-label={expanded?'Exit expanded room':'Expand room'}>{expanded?<Minimize2 size={18}/>:<Maximize2 size={18}/>}</button>
      {state==='on'&&<span className="study-camera-live">● Sharing video</span>}
    </div>
    {error&&<p role="alert" className="study-camera-error">{error}</p>}
    {state==='preview'&&<div className="study-camera-preview" role="dialog" aria-label="Camera preview">
      <strong>Camera preview</strong>
      <video ref={previewRef} autoPlay playsInline muted className={facing==='user'?'is-local':''}/>
      <p>Only you can see this preview. Start sharing to show video to other members connected to this room. Microphone stays off.</p>
      <div className="study-gallery-controls">
        <button type="button" className="button-outline" onClick={()=>preview(facing==='user'?'environment':'user')}><SwitchCamera size={16}/> Switch camera</button>
        <button type="button" className="button-lime" onClick={share}>Start sharing</button>
      </div>
    </div>}
    {state==='opening'&&<p role="status">Opening camera…</p>}
    {state==='connecting'&&<p role="status">Connecting to camera room…</p>}
    {children(tracks)}
  </section>
}
