import { useId } from 'react'

// Original Ember character. The silhouette and face remain legible at icon size.
export default function Ember({ mood = 'focused', className = '' }) {
  const id = useId().replace(/:/g, '')
  const sleepy = mood === 'sleeping'
  const happy = mood === 'celebrating'
  return <svg className={className} viewBox="0 0 280 280" role="img" aria-label={`Ember, the ${mood} DailyStreak mascot`}>
    <defs><linearGradient id={id} x1="0" y1="0" x2="0.8" y2="1"><stop stopColor="#ffb044"/><stop offset="1" stopColor="#f45b1b"/></linearGradient></defs>
    <path d="M58 164C33 155 25 171 32 187c7 15 25 19 43 14M218 159c25-11 38 1 34 18-4 16-20 24-38 23" fill="#f36b22" stroke="#9e3715" strokeWidth="5" strokeLinejoin="round"/>
    <path d="M89 221c-11 7-18 21-10 29 10 10 35 2 45-9m35-1c12 12 35 16 44 6 8-10-2-23-15-29" fill="#e9561c" stroke="#9e3715" strokeWidth="5" strokeLinecap="round"/>
    <path d="M141 20c13 34 41 40 47 70 10-9 14-21 15-31 27 27 40 60 36 96-4 56-43 86-99 86-58 0-98-34-98-85 0-38 21-68 50-91-3 21 1 34 9 42 0-38 24-58 40-87Z" fill={`url(#${id})`} stroke="#a73d19" strokeWidth="6" strokeLinejoin="round"/>
    <path d="M142 92c4 22 25 32 29 51 6-5 10-11 11-18 18 21 26 39 22 58-5 28-31 45-63 45-37 0-65-23-65-53 0-21 11-39 28-54 0 15 5 24 11 28 2-24 16-39 27-57Z" fill="#ffcb64"/>
    {sleepy ? <g fill="none" stroke="#412319" strokeWidth="6" strokeLinecap="round"><path d="M91 165q13 12 26 0m43 0q13 12 26 0"/></g> : <g fill="#412319"><ellipse cx="105" cy="164" rx="10" ry="15"/><ellipse cx="173" cy="164" rx="10" ry="15"/><circle cx="108" cy="158" r="3.5" fill="#fff5dd"/><circle cx="176" cy="158" r="3.5" fill="#fff5dd"/></g>}
    {happy ? <path d="M126 188q14 25 29 0Z" fill="#592719"/> : <path d="M130 189q10 8 20 0" fill="none" stroke="#592719" strokeWidth="5" strokeLinecap="round"/>}
    <path d="M67 115q7-17 16-23" fill="none" stroke="#ffd181" strokeWidth="6" strokeLinecap="round"/>
  </svg>
}
