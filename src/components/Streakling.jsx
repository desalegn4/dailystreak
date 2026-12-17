import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'

const stages = [
  { name: 'Little Sprout', min: 0, next: 300, description: 'A tiny new friend. Every focused minute helps it grow.' },
  { name: 'Forestling', min: 300, next: 900, description: 'Your companion is finding its feet and discovering the world.' },
  { name: 'Grove Keeper', min: 900, next: 1800, description: 'A confident little guardian, growing stronger with every session.' },
  { name: 'Elder Sprout', min: 1800, next: null, description: 'A fully grown guardian. This is only the beginning of its story.' },
]

function Creature({ stage, mood }) {
  const mature = stage >= 2
  const grown = stage >= 1
  return (
    <motion.svg
      className={`streakling-creature streakling-${mood} streakling-stage-${stage}`}
      viewBox="0 0 220 190"
      role="img"
      aria-label={`Your ${stages[stage].name.toLowerCase()} companion, ${mood}`}
      initial={{ y: 8, rotate: -2 }}
      animate={{ y: mood === 'focus' ? [0, -3, 0] : mood === 'rest' ? [0, 2, 0] : [0, -5, 0], rotate: mood === 'curious' ? [0, 5, 0] : 0 }}
      transition={{ duration: mood === 'focus' ? 2.4 : 3.8, repeat: Infinity, ease: 'easeInOut' }}
    >
      <defs>
        <linearGradient id="streakling-body" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#b8df86" />
          <stop offset="58%" stopColor="#78b85c" />
          <stop offset="100%" stopColor="#477f48" />
        </linearGradient>
        <linearGradient id="streakling-belly" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#e5efc8" />
          <stop offset="100%" stopColor="#b9d69a" />
        </linearGradient>
      </defs>
      {mature && <path d="M110 55 C92 32 91 15 108 7 C126 17 126 35 110 55Z" fill="#8bc86b" stroke="#477f48" strokeWidth="2" />}
      {grown && <path d="M78 65 C47 54 44 35 57 27 C77 32 85 47 78 65Z" fill="#a6d878" stroke="#477f48" strokeWidth="2" />}
      <path d="M68 139 C47 153 46 166 59 169 C74 171 83 157 87 145Z" fill="#548d4d" />
      <path d="M151 139 C173 151 176 165 162 169 C148 171 138 157 134 145Z" fill="#548d4d" />
      <ellipse cx="110" cy="111" rx={mature ? 67 : grown ? 62 : 57} ry={mature ? 65 : grown ? 60 : 56} fill="url(#streakling-body)" stroke="#477f48" strokeWidth="3" />
      <ellipse cx="110" cy="132" rx="37" ry="29" fill="url(#streakling-belly)" opacity=".9" />
      <path d="M62 91 C48 74 49 60 63 56 C80 64 82 79 72 95Z" fill="#7eae5e" stroke="#477f48" strokeWidth="2" />
      <path d="M158 91 C172 74 171 60 157 56 C140 64 138 79 148 95Z" fill="#7eae5e" stroke="#477f48" strokeWidth="2" />
      <ellipse cx="88" cy={mood === 'rest' ? 105 : 108} rx="7" ry={mood === 'rest' ? 2 : 9} fill="#243d2c" />
      <ellipse cx="132" cy={mood === 'rest' ? 105 : 108} rx="7" ry={mood === 'rest' ? 2 : 9} fill="#243d2c" />
      {mood !== 'rest' && <><circle cx="90" cy="105" r="2.5" fill="#fff" /><circle cx="134" cy="105" r="2.5" fill="#fff" /></>}
      <ellipse cx="73" cy="122" rx="9" ry="5" fill="#e99c83" opacity=".58" />
      <ellipse cx="147" cy="122" rx="9" ry="5" fill="#e99c83" opacity=".58" />
      {mood === 'focus' ? <path d="M101 126 Q110 132 119 126" fill="none" stroke="#35543b" strokeWidth="3" strokeLinecap="round" /> : mood === 'rest' ? <path d="M102 125 Q110 122 118 125" fill="none" stroke="#35543b" strokeWidth="2.5" strokeLinecap="round" /> : <path d="M101 123 Q110 135 119 123" fill="none" stroke="#35543b" strokeWidth="3" strokeLinecap="round" />}
      <path d="M109 59 C102 43 106 28 118 21 C128 37 124 50 109 59Z" fill="#a5d96e" stroke="#477f48" strokeWidth="2" />
      {mature && <path d="M119 52 C130 35 145 34 151 43 C143 57 132 60 119 52Z" fill="#6cae5d" stroke="#477f48" strokeWidth="2" />}
      <path d="M104 157 Q110 162 116 157" fill="none" stroke="#477f48" strokeWidth="2" strokeLinecap="round" />
      {mood === 'celebrate' && <g className="streakling-sparkles" fill="#d6ed8a"><path d="M34 65 L38 76 L49 80 L38 84 L34 96 L30 84 L19 80 L30 76Z" /><path d="M184 78 L187 86 L195 89 L187 92 L184 100 L181 92 L173 89 L181 86Z" /></g>}
      {mood === 'rest' && <g fill="#8cae79" fontSize="17" fontWeight="700"><text x="159" y="46">z</text><text x="174" y="30" fontSize="12">z</text></g>}
    </motion.svg>
  )
}

export default function Streakling({ xp = 0, activeSession, firstName = 'there' }) {
  const [introOpen, setIntroOpen] = useState(false)
  const [imageFailed, setImageFailed] = useState(false)

  useEffect(() => {
    try {
      if (!window.localStorage.getItem('dailystreak-pet-introduced-v1')) setIntroOpen(true)
    } catch {
      setIntroOpen(false)
    }
  }, [])

  const meetPet = () => {
    try {
      window.localStorage.setItem('dailystreak-pet-introduced-v1', 'yes')
    } catch {
      // The companion remains available even if browser storage is disabled.
    }
    setIntroOpen(false)
  }

  const totalXp = Math.max(0, Number(xp) || 0)
  const stageIndex = stages.reduce((current, stage, index) => totalXp >= stage.min ? index : current, 0)
  const stage = stages[stageIndex]
  const sessionStatus = activeSession?.status
  const mood = sessionStatus === 'running' || sessionStatus === 'completing'
    ? 'focus'
    : sessionStatus === 'paused'
      ? 'rest'
      : 'curious'
  const progress = stage.next
    ? Math.min(100, Math.round(((totalXp - stage.min) / (stage.next - stage.min)) * 100))
    : 100
  const nextText = stage.next
    ? `${Math.max(0, stage.next - totalXp)} XP until the next growth stage`
    : 'Your companion has reached its first full-grown form'

  return (
    <>
      <section className="streakling-card" aria-label="Your growing companion">
        <div className="streakling-art">
          <span className="streakling-orbit streakling-orbit-one" />
          <span className="streakling-orbit streakling-orbit-two" />
          {stageIndex === 0 && !imageFailed
            ? <motion.img
                key={mood}
                className="streakling-baby-art"
                src="/streakling/baby.jpg?v=3"
                alt="Your tiny green leafy forest companion"
                onError={() => setImageFailed(true)}
                initial={{ y: 8, scale: .96 }}
                animate={{ y: mood === 'focus' ? [0, -2, 0] : mood === 'rest' ? [0, 2, 0] : [0, -4, 0], scale: 1 }}
                transition={{ duration: mood === 'focus' ? 2.1 : 3.4, repeat: Infinity, ease: 'easeInOut' }}
              />
            : <Creature stage={stageIndex} mood={mood} />}
          {mood === 'focus' && <span className="streakling-mood-note">FOCUSING WITH YOU</span>}
          <span className="streakling-ground" />
        </div>
        <div className="streakling-copy">
          <div className="streakling-kicker"><span className="streakling-status-dot" /> YOUR COMPANION <span className="streakling-stage-label">STAGE {stageIndex + 1}</span></div>
          <h2 className="font-display">{stage.name}</h2>
          <p className="streakling-description">{mood === 'focus' ? 'Shhh… your little friend is focusing right alongside you.' : mood === 'rest' ? 'Taking a quiet breather. Your progress is safe.' : stage.description}</p>
          <div className="streakling-growth-meta"><span>GROWTH</span><strong>{totalXp.toLocaleString()} XP</strong></div>
          <div className="streakling-growth-track" role="progressbar" aria-label="Companion growth" aria-valuenow={progress} aria-valuemin="0" aria-valuemax="100"><span style={{ width: `${progress}%` }} /></div>
          <small className="streakling-next">{nextText}</small>
        </div>
      </section>

      {introOpen && (
        <div className="pet-intro-backdrop" role="presentation" onClick={meetPet}>
          <motion.section
            className="pet-intro-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="pet-intro-title"
            onClick={(event) => event.stopPropagation()}
            initial={{ opacity: 0, y: 18, scale: .96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: .28, ease: 'easeOut' }}
          >
            <span className="pet-intro-kicker">A LITTLE FRIEND HAS FOUND YOU</span>
            {!imageFailed && <img src="/streakling/baby.jpg?v=3" alt="Your new leafy forest companion" onError={() => setImageFailed(true)} />}
            <h2 className="font-display" id="pet-intro-title">Meet your new study buddy{firstName ? `, ${firstName}` : ''}!</h2>
            <p>This little sprout will grow as you keep showing up for yourself. Focus, rest, and celebrate together — every step counts.</p>
            <button className="button-lime pet-intro-button" type="button" onClick={meetPet}>Let's grow together <span aria-hidden="true">🌱</span></button>
            <button className="pet-intro-skip" type="button" onClick={meetPet}>Maybe later</button>
          </motion.section>
        </div>
      )}
    </>
  )
}
