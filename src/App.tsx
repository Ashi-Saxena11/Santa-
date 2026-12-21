import { useState } from 'react'
import { Bookmark, CalendarDays, ChevronRight, CloudSun, Home, Plus, Search, Shirt, Sparkles, Sun, UserRound, WandSparkles, X } from 'lucide-react'
import './App.css'

type Tab = 'Today' | 'Discover' | 'Create' | 'Closet' | 'Me'

const closet = [
  { name: 'White shirt', category: 'Tops', color: '#f3efe6', image: 'https://images.unsplash.com/photo-1605763240000-7e93b172d754?auto=format&fit=crop&w=500&q=85' },
  { name: 'Indigo denim', category: 'Bottoms', color: '#5274a0', image: 'https://images.unsplash.com/photo-1541099649105-f69ad21f3246?auto=format&fit=crop&w=500&q=85' },
  { name: 'Black blazer', category: 'Outerwear', color: '#252525', image: 'https://images.unsplash.com/photo-1594633312681-425c7b97ccd1?auto=format&fit=crop&w=500&q=85' },
  { name: 'Silk saree', category: 'Ethnic', color: '#b84b43', image: 'https://images.unsplash.com/photo-1583391733981-8498408e3cfd?auto=format&fit=crop&w=500&q=85' },
  { name: 'Red kurta', category: 'Ethnic', color: '#bd5548', image: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=500&q=85' },
  { name: 'Tan trousers', category: 'Bottoms', color: '#b49a7a', image: 'https://images.unsplash.com/photo-1594633313593-bab3825d0caf?auto=format&fit=crop&w=500&q=85' },
]

const trends = [
  { title: 'Quiet luxury, everyday', tag: 'Made for work', match: '4 of 5 pieces', image: 'https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=900&q=90', tone: '#ded2c1' },
  { title: 'Monsoon in motion', tag: 'Light layers', match: '3 of 4 pieces', image: 'https://images.unsplash.com/photo-1529139574466-a303027c1d8b?auto=format&fit=crop&w=900&q=90', tone: '#9baec1' },
  { title: 'The new Indian after-dark', tag: 'Festive 2026', match: '3 of 4 pieces', image: 'https://images.unsplash.com/photo-1583391733981-8498408e3cfd?auto=format&fit=crop&w=900&q=90', tone: '#b77a63' },
]

function App() {
  const [active, setActive] = useState<Tab>('Discover')
  const [mood, setMood] = useState('Light & breezy')
  const [saved, setSaved] = useState<number[]>([])
  const [category, setCategory] = useState('All')
  const [wardrobe, setWardrobe] = useState(closet)
  const [addOpen, setAddOpen] = useState(false)
  const [addStep, setAddStep] = useState<'choose' | 'details' | 'preview'>('choose')
  const [pieceDetails, setPieceDetails] = useState({ name: '', category: 'Top', subtype: '', mainColor: 'Ivory', fabric: 'Cotton', occasion: 'Everyday', season: 'All year' })

  const toggleSaved = (index: number) => setSaved((current) => current.includes(index) ? current.filter((item) => item !== index) : [...current, index])

  const openAdd = () => {
    setAddStep('choose')
    setAddOpen(true)
  }

  const closeAdd = () => {
    setAddOpen(false)
    setAddStep('choose')
  }

  const updatePieceDetail = (field: keyof typeof pieceDetails, value: string) => {
    setPieceDetails((current) => ({ ...current, [field]: value }))
  }

  const saveManualPiece = () => {
    const name = pieceDetails.name.trim() || `${pieceDetails.mainColor} ${pieceDetails.subtype || pieceDetails.category}`
    const categoryMap: Record<string, string> = { Top: 'Tops', Bottom: 'Bottoms', 'Ethnic set': 'Ethnic', Dress: 'Ethnic', Outerwear: 'Outerwear', Footwear: 'Tops', Accessory: 'Tops' }
    const colorMap: Record<string, string> = { Ivory: '#d9d2bd', Black: '#252525', White: '#f3f0e7', Navy: '#26384d', Blue: '#5f819f', Red: '#b95d52', Green: '#687a63', Mustard: '#c6a54c', Pink: '#d2a8a6', Brown: '#806d5a' }
    setWardrobe((current) => [{
      name,
      category: categoryMap[pieceDetails.category] || pieceDetails.category,
      color: colorMap[pieceDetails.mainColor] || '#d7d1c1',
      image: 'https://images.unsplash.com/photo-1445205170230-053b83016050?auto=format&fit=crop&w=500&q=85',
    }, ...current])
    closeAdd()
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <button className="brand" onClick={() => setActive('Discover')} aria-label="Go to Discover">GRWM</button>
        <div className="top-actions">
          <button className="icon-button" aria-label="Search"><Search size={20} /></button>
          <button className="avatar" aria-label="Profile">AS</button>
        </div>
      </header>

      <main className="main-content">
        {active === 'Discover' && (
          <section className="screen discover-screen">
            <div className="screen-heading"><div><p className="eyebrow">Your edit</p><h1>Looks worth wearing</h1></div><button className="text-button">This week</button></div>
            <div className="trend-grid">
              {trends.map((trend, index) => (
                <article className="trend-card" key={trend.title}>
                  <div className="trend-image-wrap">
                    <img src={trend.image} alt={trend.title} />
                    <button className={`save-button ${saved.includes(index) ? 'saved' : ''}`} onClick={() => toggleSaved(index)} aria-label="Save look"><Bookmark size={18} fill={saved.includes(index) ? 'currentColor' : 'none'} /></button>
                  </div>
                  <div className="trend-info">
                    <div><span className="trend-tag">{trend.tag}</span><h2>{trend.title}</h2></div>
                    <div className="match-row"><div className="mini-pieces"><span style={{ background: '#f1ede3' }} /><span style={{ background: '#4b5d52' }} /><span style={{ background: '#b7a184' }} /></div><span>{trend.match}</span></div>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}

        {active === 'Today' && (
          <section className="screen">
            <div className="screen-heading"><div><p className="eyebrow">Monday, 21 December</p><h1>Good morning, Ashi</h1></div></div>
            <div className="weather-card"><div className="weather-temp"><Sun size={28} /><strong>24°</strong></div><div><strong>Warm & humid</strong><p>Light fabrics, low coverage</p></div></div>
            <h2 className="section-title">How do you feel today?</h2>
            <div className="mood-row">
              {['Light & breezy', 'Covered', 'Formal', 'Festive'].map((item) => <button key={item} className={mood === item ? 'mood active' : 'mood'} onClick={() => setMood(item)}>{item}</button>)}
            </div>
            <div className="outfit-list">
              {[wardrobe[0], wardrobe[1], wardrobe[4]].map((item, index) => <button className="outfit-row" key={item.name}><div className="outfit-number">0{index + 1}</div><img src={item.image} alt="" /><div><strong>{index === 0 ? 'Soft tailoring' : index === 1 ? 'Easy colour' : 'Festive reset'}</strong><p>{item.name} + 2 pieces</p></div><ChevronRight size={18} /></button>)}
            </div>
          </section>
        )}

        {active === 'Create' && (
          <section className="screen create-screen">
            <div className="screen-heading"><div><p className="eyebrow">Look studio</p><h1>Build a look</h1></div><button className="primary-small">Save look</button></div>
            <div className="canvas">
              <div className="canvas-grid" />
              <img className="canvas-item top" src={wardrobe[0].image} alt="White shirt" />
              <img className="canvas-item bottom" src={wardrobe[1].image} alt="Indigo denim" />
              <img className="canvas-item shoe" src="https://images.unsplash.com/photo-1543163521-1bf539c55dd2?auto=format&fit=crop&w=500&q=85" alt="Shoes" />
              <button className="canvas-shuffle" aria-label="Shuffle outfit"><WandSparkles size={18} /></button>
            </div>
            <div className="piece-tray"><span>Piece tray</span><div>{wardrobe.map((item) => <button key={item.name}><img src={item.image} alt={item.name} /></button>)}</div></div>
          </section>
        )}

        {active === 'Closet' && (
          <section className="screen closet-screen">
            <div className="screen-heading"><div><p className="eyebrow">{wardrobe.length} pieces</p><h1>My closet</h1></div><button className="add-button" onClick={openAdd}><Plus size={19} /> Add</button></div>
            <div className="category-row">{['All', 'Tops', 'Bottoms', 'Ethnic', 'Outerwear'].map((item) => <button key={item} className={category === item ? 'category active' : 'category'} onClick={() => setCategory(item)}>{item}</button>)}</div>
            <div className="closet-grid">
              {wardrobe.filter((item) => category === 'All' || item.category === category).map((item) => <button className="closet-card" key={item.name}><div className="closet-image"><img src={item.image} alt={item.name} /><span className="color-dot" style={{ background: item.color }} /></div><strong>{item.name}</strong><span>{item.category}</span></button>)}
            </div>
          </section>
        )}

        {active === 'Me' && (
          <section className="screen me-screen">
            <div className="profile-head"><div className="large-avatar">AS</div><div><p className="eyebrow">Your wardrobe</p><h1>Ashi Saxena</h1></div></div>
            <div className="goal-grid">
              <button><CalendarDays size={22} /><span><strong>Plan a trip</strong><small>Pack for 5 days</small></span><ChevronRight size={18} /></button>
              <button><Shirt size={22} /><span><strong>Office day</strong><small>Build a formal look</small></span><ChevronRight size={18} /></button>
              <button><Sparkles size={22} /><span><strong>Wedding guest</strong><small>Choose ethnic wear</small></span><ChevronRight size={18} /></button>
            </div>
            <h2 className="section-title">Recent</h2>
            <div className="recent-row"><div><strong>Wore it 3 times</strong><p>White shirt · this month</p></div><div className="recent-dots"><span /><span /><span /></div></div>
          </section>
        )}
      </main>

      {addOpen && <div className="modal-backdrop" onClick={closeAdd}><div className="add-modal" onClick={(event) => event.stopPropagation()}><button className="modal-close" onClick={closeAdd}><X size={19} /></button>
        {addStep === 'choose' && <><h2>Add a piece</h2><div className="add-options"><button><Plus size={21} /><strong>Take photo</strong></button><button><Home size={21} /><strong>From gallery</strong></button><button><Search size={21} /><strong>Order link</strong></button></div><button className="manual-add" onClick={() => setAddStep('details')}><Shirt size={18} /><span><strong>I don't have a photo</strong><small>Fill in the details manually</small></span><ChevronRight size={18} /></button></>}
        {addStep === 'details' && <><div className="modal-heading"><div><p className="eyebrow">Manual entry</p><h2>Tell us about the piece</h2></div><span className="step-count">1 of 2</span></div><div className="piece-form"><label>Name<input value={pieceDetails.name} onChange={(event) => updatePieceDetail('name', event.target.value)} placeholder="e.g. Blue linen shirt" /></label><label>Category<select value={pieceDetails.category} onChange={(event) => updatePieceDetail('category', event.target.value)}><option>Top</option><option>Bottom</option><option>Dress</option><option>Ethnic set</option><option>Outerwear</option><option>Footwear</option><option>Accessory</option></select></label><label>Sub-type<input value={pieceDetails.subtype} onChange={(event) => updatePieceDetail('subtype', event.target.value)} placeholder="Shirt, kurta, jeans..." /></label><label>Main colour<select value={pieceDetails.mainColor} onChange={(event) => updatePieceDetail('mainColor', event.target.value)}><option>Ivory</option><option>Black</option><option>White</option><option>Navy</option><option>Blue</option><option>Red</option><option>Green</option><option>Mustard</option><option>Pink</option><option>Brown</option></select></label><label>Fabric<select value={pieceDetails.fabric} onChange={(event) => updatePieceDetail('fabric', event.target.value)}><option>Cotton</option><option>Linen</option><option>Denim</option><option>Silk</option><option>Chiffon</option><option>Georgette</option><option>Knit</option><option>Wool</option><option>Satin</option></select></label><label>Occasion<select value={pieceDetails.occasion} onChange={(event) => updatePieceDetail('occasion', event.target.value)}><option>Everyday</option><option>Office</option><option>Date</option><option>Party</option><option>Wedding</option><option>Festive</option><option>Travel</option></select></label><label>Season<select value={pieceDetails.season} onChange={(event) => updatePieceDetail('season', event.target.value)}><option>All year</option><option>Summer</option><option>Monsoon</option><option>Winter</option></select></label></div><button className="generate-button" onClick={() => setAddStep('preview')} disabled={!pieceDetails.subtype && !pieceDetails.name}>Generate info card <WandSparkles size={17} /></button></>}
        {addStep === 'preview' && <><div className="modal-heading"><div><p className="eyebrow">Generated from your details</p><h2>Piece profile</h2></div><span className="step-count">2 of 2</span></div><article className="generated-card"><div className="generated-visual"><Shirt size={82} /><span>{pieceDetails.mainColor}</span></div><div className="generated-content"><div className="generated-title"><div><p>{pieceDetails.category}</p><h3>{pieceDetails.name || `${pieceDetails.mainColor} ${pieceDetails.subtype}`}</h3></div><span className="ready-dot">Ready</span></div><div className="info-grid"><div><span>Sub-type</span><strong>{pieceDetails.subtype || 'Not specified'}</strong></div><div><span>Fabric</span><strong>{pieceDetails.fabric}</strong></div><div><span>Occasion</span><strong>{pieceDetails.occasion}</strong></div><div><span>Season</span><strong>{pieceDetails.season}</strong></div></div></div></article><div className="preview-actions"><button className="secondary-button" onClick={() => setAddStep('details')}>Edit details</button><button className="generate-button" onClick={saveManualPiece}>Add to closet <Plus size={17} /></button></div></>}
      </div></div>}

      <nav className="bottom-nav" aria-label="Main navigation">
        {(['Today', 'Discover', 'Create', 'Closet', 'Me'] as Tab[]).map((tab) => (
          <button key={tab} className={active === tab ? 'nav-item active' : 'nav-item'} onClick={() => setActive(tab)}>
            {tab === 'Today' ? <CloudSun size={21} /> : tab === 'Discover' ? <Home size={21} /> : tab === 'Create' ? <WandSparkles size={21} /> : tab === 'Closet' ? <Shirt size={21} /> : <UserRound size={21} />}
            <span>{tab}</span>
          </button>
        ))}
      </nav>
    </div>
  )
}

export default App
