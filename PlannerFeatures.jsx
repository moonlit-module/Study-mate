import { useEffect, useRef, useState } from 'react'
import { dateKey, defaultProfile, loadNotes, notesStorageKey } from './PlannerFeatureData.js'
const focusDuration = 25 * 60
const breakDuration = 5 * 60

const subjects = ['Java', 'Web Development', 'Data Structures', 'Mathematics', 'English']

export function AnalyticsSection({ tasks, studyMinutes, studyLog, focusSessions }) {
  const completedTasks = tasks.filter((task) => task.completed).length
  const completionRate = tasks.length ? Math.round((completedTasks / tasks.length) * 100) : 0
  const focusMinutes = focusSessions.reduce((total, session) => total + session.minutes, 0)
  const totalStudyMinutes = studyMinutes + focusMinutes
  const dailyTotals = { ...studyLog }
  focusSessions.forEach((session) => {
    dailyTotals[session.date] = (Number(dailyTotals[session.date]) || 0) + session.minutes
  })

  const weeklyActivity = Array.from({ length: 7 }, (_, index) => {
    const date = new Date()
    date.setDate(date.getDate() - (6 - index))
    const key = dateKey(date)
    return {
      key,
      label: new Intl.DateTimeFormat('en', { weekday: 'short' }).format(date),
      minutes: Number(dailyTotals[key]) || 0,
    }
  })
  const peakMinutes = Math.max(60, ...weeklyActivity.map((day) => day.minutes))
  const weeklyTotal = weeklyActivity.reduce((total, day) => total + day.minutes, 0)
  const subjectProgress = subjects.map((subject) => {
    const matchingNames = subject === 'Data Structures' ? ['Data Structures', 'DSA'] : [subject]
    const subjectTasks = tasks.filter((task) => matchingNames.includes(task.subject))
    const completeCount = subjectTasks.filter((task) => task.completed).length
    return {
      name: subject,
      count: subjectTasks.length,
      percent: subjectTasks.length ? Math.round((completeCount / subjectTasks.length) * 100) : 0,
    }
  })

  return (
    <section className="feature-section" id="analytics" aria-labelledby="analytics-title">
      <div className="feature-heading">
        <div><span className="insight-kicker">YOUR MOMENTUM, MADE VISIBLE</span><h2 id="analytics-title">Study analytics</h2><p>Progress from completed tasks and finished focus sessions.</p></div>
      </div>
      <div className="analytics-metrics">
        <article className="feature-panel analytics-metric"><span className="metric-icon metric-violet">◷</span><span className="metric-label">Total study time</span><strong>{(totalStudyMinutes / 60).toFixed(1)}<small> hrs</small></strong><span className="metric-foot">Tasks + focus sessions</span></article>
        <article className="feature-panel analytics-metric"><span className="metric-icon metric-blue">✓</span><span className="metric-label">Completed tasks</span><strong>{completedTasks}<small> / {tasks.length}</small></strong><span className="metric-foot">{tasks.length - completedTasks} still on your list</span></article>
        <article className="feature-panel analytics-metric"><span className="metric-icon metric-pink">↗</span><span className="metric-label">Completion rate</span><strong>{completionRate}<small>%</small></strong><span className="metric-foot">Across your task list</span></article>
        <article className="feature-panel analytics-metric"><span className="metric-icon metric-mint">✦</span><span className="metric-label">This week</span><strong>{(weeklyTotal / 60).toFixed(1)}<small> hrs</small></strong><span className="metric-foot">Study time logged</span></article>
      </div>
      <div className="analytics-layout">
        <section className="feature-panel analytics-chart-panel" aria-labelledby="analytics-chart-title">
          <div className="feature-panel-heading"><div><span className="insight-kicker">LAST SEVEN DAYS</span><h3 id="analytics-chart-title">Weekly study progress</h3></div><span className="chart-period">{(weeklyTotal / 60).toFixed(1)} hrs</span></div>
          <div className="analytics-chart" role="img" aria-label={`Weekly study time: ${weeklyActivity.map((day) => `${day.label}, ${day.minutes} minutes`).join('; ')}`}>
            {weeklyActivity.map((day) => (
              <div className={`analytics-day${day.key === dateKey(new Date()) ? ' is-today' : ''}`} key={day.key} title={`${day.minutes} minutes`}>
                <span className="analytics-bar-value">{day.minutes ? `${Math.round(day.minutes / 60 * 10) / 10}h` : ''}</span>
                <div className="analytics-bar-track"><span style={{ height: `${day.minutes ? Math.max(6, day.minutes / peakMinutes * 100) : 0}%` }} /></div>
                <span className="analytics-day-label">{day.label}</span>
              </div>
            ))}
          </div>
        </section>
        <section className="feature-panel subject-analytics" aria-labelledby="subject-analytics-title">
          <div className="feature-panel-heading"><div><span className="insight-kicker">TASK COMPLETION</span><h3 id="subject-analytics-title">Subject progress</h3></div></div>
          <div className="subject-analytics-list">
            {subjectProgress.map((subject, index) => (
              <div className="subject-analytics-row" key={subject.name}>
                <div className="subject-analytics-copy"><strong>{subject.name}</strong><span>{subject.count ? `${subject.percent}% · ${subject.count} ${subject.count === 1 ? 'task' : 'tasks'}` : 'No tasks yet'}</span></div>
                <div className="subject-analytics-track" role="progressbar" aria-label={`${subject.name} completion`} aria-valuenow={subject.percent} aria-valuemin="0" aria-valuemax="100"><span className={`subject-fill-${index}`} style={{ width: `${subject.percent}%` }} /></div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </section>
  )
}

export function PomodoroTimer({ focusSessions, onFocusSessionsChange }) {
  const [mode, setMode] = useState('focus')
  const [secondsLeft, setSecondsLeft] = useState(focusDuration)
  const [timerState, setTimerState] = useState('idle')
  const [message, setMessage] = useState('Choose a mode and start when you’re ready.')
  const timerIntervalRef = useRef(null)
  const secondsLeftRef = useRef(focusDuration)

  useEffect(() => {
    if (timerState !== 'running') return undefined
    const intervalId = window.setInterval(() => {
      const nextSeconds = Math.max(0, secondsLeftRef.current - 1)
      secondsLeftRef.current = nextSeconds
      setSecondsLeft(nextSeconds)

      if (nextSeconds !== 0) return

      window.clearInterval(intervalId)
      timerIntervalRef.current = null
      setTimerState('idle')
      if (mode === 'focus') {
        const finishedAt = new Date()
        onFocusSessionsChange((currentSessions) => [...currentSessions, {
          id: Date.now() + Math.random(),
          date: dateKey(finishedAt),
          minutes: 25,
        }])
        setMode('break')
        secondsLeftRef.current = breakDuration
        setSecondsLeft(breakDuration)
        setMessage('Focus session complete. Your 5-minute break is ready.')
      } else {
        setMode('focus')
        secondsLeftRef.current = focusDuration
        setSecondsLeft(focusDuration)
        setMessage('Break complete. You’re ready for another focus session.')
      }
    }, 1000)
    timerIntervalRef.current = intervalId
    return () => {
      window.clearInterval(intervalId)
      if (timerIntervalRef.current === intervalId) timerIntervalRef.current = null
    }
  }, [mode, onFocusSessionsChange, timerState])

  const minutes = String(Math.floor(secondsLeft / 60)).padStart(2, '0')
  const seconds = String(secondsLeft % 60).padStart(2, '0')
  const focusCount = focusSessions.length

  function selectMode(nextMode) {
    setTimerState('idle')
    setMode(nextMode)
    const nextDuration = nextMode === 'focus' ? focusDuration : breakDuration
    secondsLeftRef.current = nextDuration
    setSecondsLeft(nextDuration)
    setMessage(nextMode === 'focus' ? 'A fresh 25-minute focus session.' : 'Take a moment to recharge.')
  }

  function resetTimer() {
    setTimerState('idle')
    const resetDuration = mode === 'focus' ? focusDuration : breakDuration
    secondsLeftRef.current = resetDuration
    setSecondsLeft(resetDuration)
    setMessage('Timer reset. Start when you’re ready.')
  }

  return (
    <section className="feature-section" id="pomodoro" aria-labelledby="pomodoro-title">
      <div className="feature-heading"><div><span className="insight-kicker">FOCUS, THEN REST</span><h2 id="pomodoro-title">Pomodoro timer</h2><p>One focused block at a time. Breaks are part of the plan.</p></div></div>
      <div className="pomodoro-layout">
        <section className="feature-panel timer-panel" aria-label="Pomodoro timer controls">
          <div className="timer-mode-switch" role="group" aria-label="Timer mode">
            <button className={mode === 'focus' ? 'is-active' : ''} type="button" aria-pressed={mode === 'focus'} onClick={() => selectMode('focus')}>Focus · 25 min</button>
            <button className={mode === 'break' ? 'is-active' : ''} type="button" aria-pressed={mode === 'break'} onClick={() => selectMode('break')}>Short break · 5 min</button>
          </div>
          <div className={`timer-face timer-${mode}${timerState === 'running' ? ' is-running' : ''}`} role="timer" aria-label={`${minutes} minutes ${seconds} seconds remaining`}>
            <span className="timer-face-ring" />
            <span className="timer-face-label">{mode === 'focus' ? 'DEEP FOCUS' : 'TAKE A BREATH'}</span>
            <strong>{minutes}:{seconds}</strong>
            <span className="timer-status-dot">{timerState === 'running' ? 'IN SESSION' : timerState === 'paused' ? 'PAUSED' : 'READY'}</span>
          </div>
          <div className="timer-controls">
            <button className="timer-primary" type="button" onClick={() => {
              setMessage(mode === 'focus' ? 'Stay with one thing at a time.' : 'Let your mind reset.')
              setTimerState((current) => current === 'running' ? 'paused' : 'running')
            }}>{timerState === 'running' ? 'Pause' : timerState === 'paused' ? 'Resume' : 'Start'}<span aria-hidden="true">{timerState === 'running' ? 'Ⅱ' : '▶'}</span></button>
            <button className="timer-reset" type="button" onClick={resetTimer}>Reset</button>
          </div>
          <p className="timer-message" role="status" aria-live="polite">{message}</p>
        </section>
        <aside className="feature-panel focus-summary">
          <span className="summary-spark" aria-hidden="true">✦</span>
          <span className="insight-kicker">YOUR CONSISTENCY</span>
          <strong>{focusCount}</strong>
          <span className="focus-summary-label">focus {focusCount === 1 ? 'session' : 'sessions'} completed</span>
          <div className="focus-summary-rule" />
          <p>Every completed focus block is saved to your study analytics.</p>
        </aside>
      </div>
    </section>
  )
}

export function QuickNotes() {
  const [notes, setNotes] = useState(loadNotes)
  const [search, setSearch] = useState('')
  const [activeNoteId, setActiveNoteId] = useState(null)
  const [draft, setDraft] = useState({ title: '', subject: subjects[0], content: '' })
  const [isEditing, setIsEditing] = useState(false)

  useEffect(() => {
    try {
      localStorage.setItem(notesStorageKey, JSON.stringify(notes))
    } catch {
      // Notes remain editable for the current session if storage is unavailable.
    }
  }, [notes])

  const matchingNotes = notes
    .filter((note) => `${note.title} ${note.subject} ${note.content}`.toLowerCase().includes(search.toLowerCase()))
    .sort((first, second) => second.updatedAt.localeCompare(first.updatedAt))
  const activeNote = notes.find((note) => note.id === activeNoteId)

  function createNote() {
    setActiveNoteId(null)
    setDraft({ title: '', subject: subjects[0], content: '' })
    setIsEditing(true)
  }

  function openNote(note) {
    setActiveNoteId(note.id)
    setDraft({ title: note.title, subject: note.subject, content: note.content })
    setIsEditing(false)
  }

  function editNote(note) {
    setActiveNoteId(note.id)
    setDraft({ title: note.title, subject: note.subject, content: note.content })
    setIsEditing(true)
  }

  function saveNote(event) {
    event.preventDefault()
    const title = draft.title.trim()
    const content = draft.content.trim()
    if (!title || !content) return

    const updatedNote = {
      id: activeNoteId ?? Date.now() + Math.random(),
      title,
      subject: draft.subject,
      content,
      updatedAt: new Date().toISOString(),
    }
    setNotes((currentNotes) => activeNoteId
      ? currentNotes.map((note) => note.id === activeNoteId ? updatedNote : note)
      : [updatedNote, ...currentNotes])
    setActiveNoteId(updatedNote.id)
    setDraft({ title: updatedNote.title, subject: updatedNote.subject, content: updatedNote.content })
    setIsEditing(false)
  }

  function deleteNote(noteId) {
    setNotes((currentNotes) => currentNotes.filter((note) => note.id !== noteId))
    if (activeNoteId === noteId) {
      setActiveNoteId(null)
      setIsEditing(false)
      setDraft({ title: '', subject: subjects[0], content: '' })
    }
  }

  return (
    <section className="feature-section" id="notes" aria-labelledby="notes-title">
      <div className="feature-heading notes-heading"><div><span className="insight-kicker">CATCH A THOUGHT</span><h2 id="notes-title">Quick notes</h2><p>Keep useful ideas close to your study plan.</p></div><button className="feature-primary-button" type="button" onClick={createNote}><span aria-hidden="true">+</span> New note</button></div>
      <div className="notes-layout">
        <section className="feature-panel notes-list-panel" aria-label="Saved notes">
          <label className="notes-search"><span aria-hidden="true">⌕</span><input type="search" placeholder="Search your notes" value={search} onChange={(event) => setSearch(event.target.value)} /></label>
          <div className="notes-list">
            {matchingNotes.map((note) => (
              <article className={`note-list-item${activeNoteId === note.id ? ' is-active' : ''}`} key={note.id}>
                <button type="button" onClick={() => openNote(note)}><strong>{note.title || 'Untitled note'}</strong><span>{note.subject} · {new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' }).format(new Date(note.updatedAt))}</span><small>{note.content}</small></button>
                <button className="note-delete-button" type="button" aria-label={`Delete ${note.title || 'untitled note'}`} onClick={() => deleteNote(note.id)}>×</button>
              </article>
            ))}
            {matchingNotes.length === 0 && <div className="notes-empty"><span aria-hidden="true">✎</span><strong>{notes.length ? 'No matching notes' : 'Your notes start here'}</strong><p>{notes.length ? 'Try another search term.' : 'Save a reminder, idea, or useful snippet as you study.'}</p>{!notes.length && <button type="button" onClick={createNote}>Create your first note</button>}</div>}
          </div>
        </section>
        <section className="feature-panel note-editor-panel" aria-label={isEditing ? 'Note editor' : activeNote ? 'Selected note' : 'Note details'}>
          {isEditing ? (
            <form className="note-editor" onSubmit={saveNote}>
              <div className="feature-panel-heading"><div><span className="insight-kicker">WRITE IT DOWN</span><h3>{activeNoteId ? 'Edit note' : 'New note'}</h3></div></div>
              <label>Title<input autoFocus required maxLength="100" placeholder="A memorable title" value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} /></label>
              <label>Subject<select value={draft.subject} onChange={(event) => setDraft({ ...draft, subject: event.target.value })}>{subjects.map((subject) => <option key={subject}>{subject}</option>)}</select></label>
              <label>Note<textarea required rows="7" placeholder="Capture the important details..." value={draft.content} onChange={(event) => setDraft({ ...draft, content: event.target.value })} /></label>
              <div className="note-editor-actions"><button className="feature-primary-button" type="submit">Save note</button><button className="feature-secondary-button" type="button" onClick={() => { setIsEditing(false); if (activeNote) openNote(activeNote) }}>Cancel</button></div>
            </form>
          ) : activeNote ? (
            <article className="note-reader"><div className="feature-panel-heading"><div><span className="insight-kicker">{activeNote.subject.toUpperCase()}</span><h3>{activeNote.title}</h3></div><button className="feature-secondary-button" type="button" onClick={() => editNote(activeNote)}>Edit</button></div><p>{activeNote.content}</p><span>Updated {new Intl.DateTimeFormat('en', { dateStyle: 'medium' }).format(new Date(activeNote.updatedAt))}</span></article>
          ) : (
            <div className="note-reader-empty"><span aria-hidden="true">✧</span><strong>Choose a note to read</strong><p>Or create a new note to capture your next idea.</p></div>
          )}
        </section>
      </div>
    </section>
  )
}

export function ProfileSettings({ profile, status, onSave }) {
  const [draft, setDraft] = useState(() => ({ ...profile }))

  function saveSettings(event) {
    event.preventDefault()
    const savedProfile = {
      ...draft,
      displayName: draft.displayName.trim() || defaultProfile.displayName,
      studyFocus: draft.studyFocus.trim(),
      dailyGoal: Math.min(16, Math.max(1, Number(draft.dailyGoal) || defaultProfile.dailyGoal)),
    }
    onSave(savedProfile, 'Settings saved on this device.')
  }

  function resetSettings() {
    const resetProfile = { ...defaultProfile }
    setDraft(resetProfile)
    onSave(resetProfile, 'Settings reset to defaults.')
  }

  return (
    <section className="feature-section" id="profile" aria-labelledby="profile-title">
      <div className="feature-heading"><div><span className="insight-kicker">MAKE THIS SPACE YOURS</span><h2 id="profile-title">Profile &amp; settings</h2><p>Personalize your planner on this device.</p></div></div>
      <form className="feature-panel profile-form" onSubmit={saveSettings}>
        <div className="profile-avatar" aria-hidden="true">{(draft.displayName.trim()[0] || 'S').toUpperCase()}</div>
        <div className="profile-fields">
          <label>Display name<input required maxLength="40" value={draft.displayName} onChange={(event) => setDraft({ ...draft, displayName: event.target.value })} placeholder="What should we call you?" /></label>
          <label>Study focus<input maxLength="70" value={draft.studyFocus} onChange={(event) => setDraft({ ...draft, studyFocus: event.target.value })} placeholder="e.g. Computer science" /></label>
          <label>Daily study goal<select value={draft.dailyGoal} onChange={(event) => setDraft({ ...draft, dailyGoal: Number(event.target.value) })}>{Array.from({ length: 16 }, (_, index) => index + 1).map((hours) => <option value={hours} key={hours}>{hours} {hours === 1 ? 'hour' : 'hours'}</option>)}</select></label>
          <label>Accent theme<select value={draft.theme} onChange={(event) => setDraft({ ...draft, theme: event.target.value })}><option value="violet">Violet glow</option><option value="blue">Electric blue</option><option value="pink">Rose violet</option></select></label>
        </div>
        <p className="profile-storage-note">Profile and theme preferences are saved locally in this browser. This demo does not provide secure multi-user account storage.</p>
        <div className="profile-actions"><button className="feature-primary-button" type="submit">Save settings</button><button className="feature-secondary-button" type="button" onClick={resetSettings}>Reset defaults</button>{status && <span role="status">{status}</span>}</div>
      </form>
    </section>
  )
}
