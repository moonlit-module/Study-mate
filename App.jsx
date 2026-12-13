
import { useEffect, useState } from 'react'
import { AnalyticsSection, PomodoroTimer, ProfileSettings, QuickNotes } from './PlannerFeatures.jsx'
import { defaultProfile, focusStorageKey, isValidDateKey, loadFocusSessions, loadProfile, profileStorageKey } from './PlannerFeatureData.js'
import './App.css'

const storageKey = 'studymate-planner'
const sessionsStorageKey = 'studymate-sessions'

const subjects = [
  { name: 'Java', icon: '</>', color: 'violet', progress: 60 },
  { name: 'Web Development', icon: '◎', color: 'blue', progress: 30 },
  { name: 'Data Structures', icon: '▤', color: 'mint', progress: 50 },
  { name: 'Mathematics', icon: 'π', color: 'pink', progress: 20 },
  { name: 'English', icon: 'A', color: 'orange', progress: 70 },
]
const taskSubjects = [...subjects.map((subject) => subject.name), 'DSA', 'College']

const initialTasks = [
  { id: 1, title: 'Study Java basics', subject: 'Java', time: '2 hrs', minutes: 120, completed: false },
  { id: 2, title: 'Practice coding problems', subject: 'DSA', minutes: 60, completed: false },
  { id: 3, title: 'Complete college assignment', subject: 'College', minutes: 90, completed: false },
]

const today = new Intl.DateTimeFormat('en', {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
  year: 'numeric',
}).format(new Date())

function getDateKey(date = new Date()) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function updateDailyLog(log, dateKey, minutes) {
  const updatedMinutes = Math.max(0, (Number(log[dateKey]) || 0) + minutes)
  if (updatedMinutes === 0) {
    const remainingLog = { ...log }
    delete remainingLog[dateKey]
    return remainingLog
  }
  return { ...log, [dateKey]: updatedMinutes }
}

function getStudyStreak(studyLog) {
  const activeDates = new Set(Object.entries(studyLog)
    .filter(([, minutes]) => Number(minutes) > 0)
    .map(([dateKey]) => dateKey))
  const cursor = new Date()

  if (!activeDates.has(getDateKey(cursor))) cursor.setDate(cursor.getDate() - 1)

  let streak = 0
  while (activeDates.has(getDateKey(cursor))) {
    streak += 1
    cursor.setDate(cursor.getDate() - 1)
  }
  return streak
}

function formatDueDate(date) {
  if (!date || Number.isNaN(Date.parse(`${date}T00:00:00`))) return 'No due date'
  return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' }).format(new Date(`${date}T00:00:00`))
}

function loadSessions() {
  try {
    const savedSessions = JSON.parse(localStorage.getItem(sessionsStorageKey))
    if (!Array.isArray(savedSessions)) return []

    return savedSessions
      .filter((session) => session && typeof session === 'object' && !Array.isArray(session))
      .map((session, index) => {
        const duration = Number(session.duration)
        return {
          id: typeof session.id === 'string' || typeof session.id === 'number' ? session.id : `session-${index}`,
          subject: String(session.subject || subjects[0].name),
          date: isValidDateKey(session.date) ? session.date : getDateKey(),
          startTime: typeof session.startTime === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(session.startTime) ? session.startTime : '09:00',
          duration: Number.isFinite(duration) ? Math.min(480, Math.max(5, duration)) : 60,
        }
      })
  } catch {
    return []
  }
}

function formatSessionDate(date) {
  return new Intl.DateTimeFormat('en', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  }).format(new Date(`${date}T00:00:00`))
}

function formatSessionTime(time) {
  const [hours, minutes] = time.split(':').map(Number)
  const date = new Date()
  date.setHours(hours, minutes, 0, 0)
  return new Intl.DateTimeFormat('en', { hour: 'numeric', minute: '2-digit' }).format(date)
}

function formatDuration(minutes) {
  const hours = Math.floor(minutes / 60)
  const remainingMinutes = minutes % 60
  if (!hours) return `${remainingMinutes} min`
  return remainingMinutes ? `${hours} hr ${remainingMinutes} min` : `${hours} hr`
}

function loadPlannerState() {
  try {
    const savedState = JSON.parse(localStorage.getItem(storageKey))
    if (Array.isArray(savedState?.tasks)) {
      const todayKey = getDateKey()
      const savedMinutes = Number(savedState.studyMinutes)
      const studyMinutes = Number.isFinite(savedMinutes) ? Math.max(0, savedMinutes) : 0
      const tasks = savedState.tasks
        .filter((task) => task && typeof task === 'object')
        .map((task, index) => {
          const minutes = Number(task.minutes)
          return {
            ...task,
            id: task.id ?? `saved-${index}`,
            title: String(task.title || 'Untitled task'),
            subject: String(task.subject || subjects[0].name),
            dueDate: isValidDateKey(task.dueDate) ? task.dueDate : '',
            minutes: Number.isFinite(minutes) ? Math.max(0, minutes) : 0,
            completed: Boolean(task.completed),
            completedOn: task.completed
              ? isValidDateKey(task.completedOn) ? task.completedOn : todayKey
              : null,
          }
        })
      const studyLog = savedState.studyLog && typeof savedState.studyLog === 'object' && !Array.isArray(savedState.studyLog)
        ? Object.fromEntries(Object.entries(savedState.studyLog)
          .filter(([dateKey, minutes]) => isValidDateKey(dateKey)
            && Number.isFinite(Number(minutes))
            && Number(minutes) > 0)
          .map(([dateKey, minutes]) => [dateKey, Number(minutes)]))
        : studyMinutes > 0 ? { [todayKey]: studyMinutes } : {}

      return {
        tasks,
        studyMinutes,
        studyLog,
      }
    }
  } catch {
    // Ignore unavailable or invalid saved data and start with the sample plan.
  }

  return { tasks: initialTasks, studyMinutes: 0, studyLog: {} }
}

function App() {
  const [planner, setPlanner] = useState(loadPlannerState)
  const { tasks, studyMinutes, studyLog } = planner
  const [profile, setProfile] = useState(loadProfile)
  const [profileStatus, setProfileStatus] = useState('')
  const [focusSessions, setFocusSessions] = useState(loadFocusSessions)
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [authMode, setAuthMode] = useState('login')
  const [authEmail, setAuthEmail] = useState('')
  const [authPassword, setAuthPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [activeNav, setActiveNav] = useState('Dashboard')
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false)
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [isSettingsOpen, setIsSettingsOpen] = useState(false)
  const [newTask, setNewTask] = useState({ title: '', subject: subjects[0].name, dueDate: '', minutes: '45' })
  const [sessions, setSessions] = useState(loadSessions)
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const date = new Date()
    return new Date(date.getFullYear(), date.getMonth(), 1)
  })
  const [selectedCalendarDate, setSelectedCalendarDate] = useState(null)
  const [isSessionFormOpen, setIsSessionFormOpen] = useState(false)
  const [editingSessionId, setEditingSessionId] = useState(null)
  const [sessionDraft, setSessionDraft] = useState({ subject: subjects[0].name, date: getDateKey(), startTime: '09:00', duration: '60' })

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(planner))
    } catch {
      // Keep the planner usable when browser storage is unavailable.
    }
  }, [planner])

  useEffect(() => {
    try {
      localStorage.setItem(sessionsStorageKey, JSON.stringify(sessions))
    } catch {
      // Keep the timetable usable when browser storage is unavailable.
    }
  }, [sessions])

  useEffect(() => {
    try {
      localStorage.setItem(focusStorageKey, JSON.stringify(focusSessions))
    } catch {
      // Keep focus sessions available for the current session if storage is unavailable.
    }
  }, [focusSessions])

  useEffect(() => {
    try {
      localStorage.setItem(profileStorageKey, JSON.stringify(profile))
    } catch {
      // Keep profile settings available for the current session if storage is unavailable.
    }
  }, [profile])

  const completedTasks = tasks.filter((task) => task.completed).length
  const pendingTasks = tasks.length - completedTasks
  const focusStudyMinutes = focusSessions.reduce((total, session) => total + session.minutes, 0)
  const totalStudyMinutes = studyMinutes + focusStudyMinutes
  const studyHours = (totalStudyMinutes / 60).toFixed(1)
  const progress = Math.min(100, Math.round((totalStudyMinutes / (profile.dailyGoal * 60)) * 100))
  const todayKey = getDateKey()
  const combinedStudyLog = focusSessions.reduce(
    (log, session) => updateDailyLog(log, session.date, session.minutes),
    studyLog,
  )
  const studyStreak = getStudyStreak(combinedStudyLog)
  const weeklyActivity = Array.from({ length: 7 }, (_, index) => {
    const date = new Date()
    date.setDate(date.getDate() - (6 - index))
    const dateKey = getDateKey(date)
    return {
      dateKey,
      label: new Intl.DateTimeFormat('en', { weekday: 'short' }).format(date),
      minutes: Number(combinedStudyLog[dateKey]) || 0,
    }
  })
  const weeklyMinutes = weeklyActivity.reduce((total, day) => total + day.minutes, 0)
  const maxDailyMinutes = Math.max(60, ...weeklyActivity.map((day) => day.minutes))
  const now = new Date()
  const upcomingSessions = sessions
    .filter((session) => new Date(`${session.date}T${session.startTime}:00`) >= now)
    .sort((first, second) => (
      new Date(`${first.date}T${first.startTime}:00`) - new Date(`${second.date}T${second.startTime}:00`)
    ))
  const visibleSessions = selectedCalendarDate
    ? sessions
      .filter((session) => session.date === selectedCalendarDate)
      .sort((first, second) => first.startTime.localeCompare(second.startTime))
    : upcomingSessions
  const calendarOffset = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), 1).getDay()
  const calendarDays = Array.from({ length: Math.ceil((calendarOffset + new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 0).getDate()) / 7) * 7 }, (_, index) => (
    new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), index - calendarOffset + 1)
  ))
  const sessionDays = new Set(sessions.map((session) => session.date))

  function updateCalendarMonth(monthOffset) {
    setCalendarMonth((currentMonth) => (
      new Date(currentMonth.getFullYear(), currentMonth.getMonth() + monthOffset, 1)
    ))
  }

  function openNewSessionForm() {
    setEditingSessionId(null)
    setSessionDraft({
      subject: subjects[0].name,
      date: selectedCalendarDate || getDateKey(),
      startTime: '09:00',
      duration: '60',
    })
    setIsSessionFormOpen(true)
  }

  function editSession(session) {
    setEditingSessionId(session.id)
    setSessionDraft({
      subject: session.subject,
      date: session.date,
      startTime: session.startTime,
      duration: String(session.duration),
    })
    setIsSessionFormOpen(true)
  }

  function saveSession(event) {
    event.preventDefault()
    const session = {
      id: editingSessionId ?? Date.now() + Math.random(),
      subject: sessionDraft.subject,
      date: sessionDraft.date,
      startTime: sessionDraft.startTime,
      duration: Number(sessionDraft.duration),
    }
    if (!session.date || !session.startTime || !Number.isFinite(session.duration)) return

    setSessions((currentSessions) => editingSessionId
      ? currentSessions.map((item) => item.id === editingSessionId ? session : item)
      : [...currentSessions, session])
    setSelectedCalendarDate(session.date)
    setCalendarMonth(new Date(`${session.date}T00:00:00`))
    setIsSessionFormOpen(false)
    setEditingSessionId(null)
  }

  function deleteSession(sessionId) {
    setSessions((currentSessions) => currentSessions.filter((session) => session.id !== sessionId))
  }

  function saveProfile(nextProfile, statusMessage = 'Settings saved on this device.') {
    setProfile(nextProfile)
    setProfileStatus(statusMessage)
  }

  function toggleTask(taskId) {
    setPlanner((currentPlanner) => {
      const task = currentPlanner.tasks.find((item) => item.id === taskId)
      if (!task) return currentPlanner

      return {
        tasks: currentPlanner.tasks.map((item) => (
          item.id === taskId
            ? { ...item, completed: !item.completed, completedOn: task.completed ? null : todayKey }
            : item
        )),
        studyMinutes: Math.max(0, currentPlanner.studyMinutes + (task.completed ? -task.minutes : task.minutes)),
        studyLog: updateDailyLog(
          currentPlanner.studyLog || {},
          task.completed ? task.completedOn || todayKey : todayKey,
          task.completed ? -task.minutes : task.minutes,
        ),
      }
    })
  }

  function deleteTask(taskId) {
    setPlanner((currentPlanner) => {
      const task = currentPlanner.tasks.find((item) => item.id === taskId)
      if (!task) return currentPlanner

      return {
        tasks: currentPlanner.tasks.filter((item) => item.id !== taskId),
        studyMinutes: Math.max(0, currentPlanner.studyMinutes - (task.completed ? task.minutes : 0)),
        studyLog: task.completed
          ? updateDailyLog(currentPlanner.studyLog || {}, task.completedOn || todayKey, -task.minutes)
          : currentPlanner.studyLog || {},
      }
    })
  }

  function addTask(event) {
    event.preventDefault()
    const title = newTask.title.trim()
    if (!title) return

    setPlanner((currentPlanner) => ({
      ...currentPlanner,
      tasks: [...currentPlanner.tasks, {
        id: Date.now() + Math.random(),
        title,
        subject: newTask.subject,
        dueDate: newTask.dueDate,
        minutes: Number(newTask.minutes),
        completed: false,
      }],
    }))
    setNewTask({ title: '', subject: subjects[0].name, dueDate: '', minutes: '45' })
    setIsFormOpen(false)
  }

  function handleDemoAuth(event) {
    event.preventDefault()
    setIsAuthenticated(true)
    setAuthPassword('')
  }

  if (!isAuthenticated) {
    const isSignup = authMode === 'signup'

    return (
      <main className="auth-screen">
        <section className="auth-story" aria-label="StudyMate introduction">
          <div className="auth-art" aria-hidden="true">
            <span className="auth-art-orb auth-art-orb-blue" />
            <span className="auth-art-orb auth-art-orb-violet" />
            <span className="auth-glass-shape glass-shape-tall" />
            <span className="auth-glass-shape glass-shape-small" />
            <span className="auth-floating-icon floating-cap">🎓</span>
            <span className="auth-floating-icon floating-books">📚</span>
            <span className="auth-floating-icon floating-notebook">📓</span>
            <span className="auth-floating-icon floating-pencil">✎</span>
            <span className="auth-twinkle twinkle-one">✦</span>
            <span className="auth-twinkle twinkle-two">✧</span>
            <span className="auth-twinkle twinkle-three">✦</span>
          </div>
          <a className="auth-brand" href="#login" aria-label="StudyMate">
            <span className="auth-brand-icon" aria-hidden="true">🎓</span>
            <span>StudyMate</span>
          </a>
          <div className="auth-story-copy">
            <span className="auth-eyebrow"><i /> YOUR SPACE TO GROW</span>
            <h1>Your Journey to<br />Success Starts <span>Here</span></h1>
            <p>Plan smarter. Study better. Achieve more.</p>
            <div className="auth-streak-preview" aria-hidden="true">
              <span className="preview-icon">✦</span>
              <span><strong>Small steps. Real progress.</strong><small>Your next chapter starts here.</small></span>
              <span className="preview-arrow">↗</span>
            </div>
          </div>
          <span className="auth-story-foot">A little progress goes a long way.</span>
          <span className="auth-orbit auth-orbit-one" aria-hidden="true" />
          <span className="auth-orbit auth-orbit-two" aria-hidden="true" />
          <span className="auth-star auth-star-one" aria-hidden="true">✧</span>
          <span className="auth-star auth-star-two" aria-hidden="true">✦</span>
        </section>

        <section className="auth-main" aria-labelledby="auth-title">
          <div className="auth-card">
            <div className="auth-card-heading">
              <span className="auth-mobile-mark" aria-hidden="true">🎓</span>
              <span className="auth-eyebrow">YOUR STUDY SPACE AWAITS</span>
              <h2 id="auth-title">{isSignup ? 'Create your space' : 'Welcome back'}</h2>
              <p>{isSignup ? 'A fresh start, one focused session at a time.' : 'Pick up where your progress left off.'}</p>
            </div>

            <div className="auth-tabs" role="tablist" aria-label="Choose sign-in mode">
              <button className={isSignup ? '' : 'is-active'} type="button" role="tab" aria-selected={!isSignup} onClick={() => setAuthMode('login')}>Log in</button>
              <button className={isSignup ? 'is-active' : ''} type="button" role="tab" aria-selected={isSignup} onClick={() => setAuthMode('signup')}>Sign up</button>
            </div>

            <form className="auth-form" onSubmit={handleDemoAuth}>
              <label htmlFor="auth-email">Email address</label>
              <div className="auth-input-wrap">
                <span aria-hidden="true">✉</span>
                <input id="auth-email" type="email" autoComplete="email" placeholder="you@example.com" required value={authEmail} onChange={(event) => setAuthEmail(event.target.value)} />
              </div>
              <label htmlFor="auth-password">Password</label>
              <div className="auth-input-wrap">
                <span aria-hidden="true">⌑</span>
                <input id="auth-password" type={showPassword ? 'text' : 'password'} autoComplete={isSignup ? 'new-password' : 'current-password'} minLength={8} placeholder="At least 8 characters" required value={authPassword} onChange={(event) => setAuthPassword(event.target.value)} />
                <button className="password-toggle" type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword} onClick={() => setShowPassword((visible) => !visible)}>{showPassword ? 'Hide' : 'Show'}</button>
              </div>
              <button className="auth-submit" type="submit">{isSignup ? 'Create demo account' : 'Continue to StudyMate'}<span aria-hidden="true">→</span></button>
            </form>

            <p className="demo-disclaimer"><span aria-hidden="true">ⓘ</span><span><strong>Demo access only.</strong> No real authentication is performed, and account credentials are never saved.</span></p>
            <p className="auth-switch-copy">{isSignup ? 'Already have a demo profile?' : 'New to StudyMate?'} <button type="button" onClick={() => setAuthMode(isSignup ? 'login' : 'signup')}>{isSignup ? 'Log in' : 'Create an account'}</button></p>
          </div>
          <span className="auth-copyright">STUDYMATE <i>·</i> YOUR PERSONAL STUDY PLANNER</span>
        </section>
      </main>
    )
  }

  return (
    <div className={`study-app theme-${profile.theme}`}>
      <aside className="sidebar">
        <a className="brand" href="#home" onClick={() => setActiveNav('Dashboard')} aria-label="StudyMate home">
          <span className="brand-mark" aria-hidden="true">🎓</span>
          <span className="brand-copy"><strong>StudyMate</strong><small>Your Personal Study Planner</small></span>
        </a>
        <button className="mobile-nav-toggle" type="button" aria-label={isMobileNavOpen ? 'Close navigation' : 'Open navigation'} aria-expanded={isMobileNavOpen} aria-controls="study-navigation" onClick={() => setIsMobileNavOpen((open) => !open)}>
          <span /><span /><span />
        </button>
        <nav className={`side-nav${isMobileNavOpen ? ' is-open' : ''}`} id="study-navigation" aria-label="Main navigation">
          {[
            { label: 'Dashboard', icon: '⌂', target: '#home' },
            { label: 'Subjects', icon: '◧', target: '#subjects' },
            { label: 'Tasks', icon: '✓', target: '#tasks' },
            { label: 'Calendar', icon: '▦', target: '#calendar' },
            { label: 'Progress', icon: '◒', target: '#progress' },
            { label: 'Analytics', icon: '▥', target: '#analytics' },
            { label: 'Pomodoro', icon: '◷', target: '#pomodoro' },
            { label: 'Quick Notes', icon: '✎', target: '#notes' },
            { label: 'Profile & Settings', icon: '◎', target: '#profile' },
          ].map((item) => (
            <a className={`nav-link${activeNav === item.label ? ' is-active' : ''}`} href={item.target} key={item.label} onClick={() => { setActiveNav(item.label); setIsMobileNavOpen(false) }}>
              <span className="nav-icon" aria-hidden="true">{item.icon}</span>{item.label}
            </a>
          ))}
          <button className={`nav-link${isSettingsOpen ? ' is-active' : ''}`} type="button" onClick={() => { setIsSettingsOpen((open) => !open); setActiveNav('Settings'); setIsMobileNavOpen(false) }}>
            <span className="nav-icon" aria-hidden="true">⚙</span>Settings
          </button>
          <button className="nav-link sign-out-link" type="button" onClick={() => { setIsAuthenticated(false); setIsMobileNavOpen(false) }}>
            <span className="nav-icon" aria-hidden="true">↪</span>Sign out
          </button>
        </nav>
        {isSettingsOpen && (
          <div className="settings-popover">
            <label htmlFor="daily-goal">Daily study goal</label>
            <div><input id="daily-goal" type="number" min="1" max="16" value={profile.dailyGoal} onChange={(event) => setProfile((currentProfile) => ({ ...currentProfile, dailyGoal: Math.min(16, Math.max(1, Number(event.target.value) || 1)) }))} /><span>hours</span></div>
          </div>
        )}
        <div className="sidebar-quote"><span>Better Study<br />Brighter Future</span><i>♡</i></div>
        <div className="sidebar-art" aria-hidden="true"><span className="plant">🪴</span><span className="book-stack">📚</span></div>
      </aside>

      <main className="dashboard" id="home">
        <header className="welcome-header">
          <div><h1>Hey, {profile.displayName || defaultProfile.displayName}! <span>👋</span></h1><p>{profile.studyFocus ? `Ready to make progress in ${profile.studyFocus}?` : 'Every small step brings you closer to your dreams.'}<br className="desktop-break" /> Let’s make today productive! <span>♥</span></p></div>
          <div className="date-card"><span className="calendar-icon">▦</span><div><strong>{today}</strong><small>My Study Dashboard</small></div><span className="sun-icon">☀</span></div>
          <span className="margin-note">You<br />Can<br />Do It <i>♥</i></span>
        </header>

        <section className="welcome-banner" aria-label="Study motivation">
          <div className="banner-cloud cloud-one" /><div className="banner-cloud cloud-two" />
          <div className="banner-student" aria-hidden="true"><span>👩🏻‍🎓</span><i>▰</i></div>
          <p className="banner-quote quote-left">Small progress<br />each day adds up to<br />big results! <span>♡</span></p>
          <span className="banner-sparkle sparkle-left">♡</span><span className="banner-sparkle sparkle-mid">✧</span>
          <p className="banner-quote quote-right">Discipline today<br />builds the success<br />of tomorrow. <span>♡</span></p>
          <div className="banner-books" aria-hidden="true"><span>✏️✂️</span><i>📚</i><b>🪴</b></div>
        </section>

        <section className="stats-grid" aria-label="Study statistics">
          <article className="stat-card stat-violet"><span className="stat-icon">▣</span><div><span className="stat-label">Total Tasks</span><strong className="stat-value">{tasks.length}</strong><span className="stat-note">Your study plan</span></div><span className="stat-arrow">›</span></article>
          <article className="stat-card stat-mint"><span className="stat-icon">☷</span><div><span className="stat-label">Pending Tasks</span><strong className="stat-value">{pendingTasks}</strong><span className="stat-note">You can do it! 💜</span></div><span className="stat-arrow">›</span></article>
          <article className="stat-card stat-pink"><span className="stat-icon">◷</span><span className="stat-content"><span className="stat-label">Study Hours</span><strong className="stat-value">{studyHours} hrs</strong><span className="stat-note">Great progress! 🙌</span></span><span className="stat-arrow">›</span></article>
          <article className="stat-card stat-yellow"><span className="stat-icon">✓</span><div><span className="stat-label">Completed Tasks</span><strong className="stat-value">{completedTasks}</strong><span className="stat-note">Keep it up!</span></div><span className="stat-arrow">›</span></article>
        </section>

        <div className="content-grid">
          <section className="panel subjects-panel" id="subjects" aria-labelledby="subjects-title">
            <div className="panel-heading"><h2 id="subjects-title"><span className="heading-icon">◧</span>My Subjects <span className="subject-count">{subjects.length}</span></h2><a href="#subjects" className="view-all" onClick={() => setActiveNav('Subjects')}>View All <span>→</span></a></div>
            <div className="subject-list">
              {subjects.map((subject) => {
                const subjectNames = subject.name === 'Data Structures' ? ['Data Structures', 'DSA'] : [subject.name]
                const subjectTasks = tasks.filter((task) => subjectNames.includes(task.subject))
                const subjectProgress = subjectTasks.length
                  ? Math.round((subjectTasks.filter((task) => task.completed).length / subjectTasks.length) * 100)
                  : 0

                return (
                  <article className="subject-row" key={subject.name}>
                    <span className={`subject-icon subject-${subject.color}`}>{subject.icon}</span>
                    <strong>{subject.name}</strong>
                    <span className="subject-progress" role="progressbar" aria-label={`${subject.name} task progress`} aria-valuenow={subjectProgress} aria-valuemin="0" aria-valuemax="100"><i className={`fill-${subject.color}`} style={{ width: `${subjectProgress}%` }} /></span>
                    <span className="subject-percent">{subjectProgress}%</span><span className="subject-chevron">›</span>
                  </article>
                )
              })}
            </div>
          </section>

          <section className="panel tasks-panel" id="tasks" aria-labelledby="tasks-title">
            <div className="panel-heading"><h2 id="tasks-title"><span className="heading-icon heading-check">✓</span>Today’s Tasks</h2><button className="add-task-button" type="button" onClick={() => setIsFormOpen((open) => !open)}><span>{isFormOpen ? '−' : '+'}</span> {isFormOpen ? 'Close' : 'Add Task'}</button></div>
            {isFormOpen && (
              <form className="task-form" onSubmit={addTask}>
                <label className="form-title">Task name<input autoFocus required maxLength="80" placeholder="What would you like to study?" value={newTask.title} onChange={(event) => setNewTask({ ...newTask, title: event.target.value })} /></label>
                <div className="form-row">
                  <label>Subject<select value={newTask.subject} onChange={(event) => setNewTask({ ...newTask, subject: event.target.value })}>{taskSubjects.map((subject) => <option key={subject}>{subject}</option>)}</select></label>
                  <label>Due date<input type="date" required value={newTask.dueDate} onChange={(event) => setNewTask({ ...newTask, dueDate: event.target.value })} /></label>
                  <label>Minutes<input type="number" min="5" max="480" step="5" value={newTask.minutes} onChange={(event) => setNewTask({ ...newTask, minutes: event.target.value })} /></label>
                </div>
                <button className="save-task-button" type="submit">Add to my day <span>→</span></button>
              </form>
            )}
            <div className="task-list">
              {tasks.map((task) => (
                <div className={`task-row${task.completed ? ' is-complete' : ''}`} key={task.id}>
                  <label className="task-toggle">
                    <input className="task-checkbox" type="checkbox" checked={task.completed} onChange={() => toggleTask(task.id)} />
                    <span className="custom-checkbox" aria-hidden="true">✓</span>
                    <span className="sr-only">Mark {task.title} as complete</span>
                  </label>
                  <span className="task-main"><strong>{task.title}</strong></span>
                  <span className={`task-subject subject-tag-${task.subject.toLowerCase().replaceAll(' ', '-')}`}>{task.subject}</span>
                  <span className="task-due-date"><i>◷</i>{formatDueDate(task.dueDate)}</span>
                  <span className="task-time">{task.minutes}m</span>
                  <button className="task-delete" type="button" aria-label={`Delete task ${task.title}`} onClick={() => deleteTask(task.id)}>×</button>
                </div>
              ))}
              {tasks.length === 0 && <p className="empty-tasks">A clear day ahead. Add a task when you’re ready.</p>}
            </div>
            <div className="task-footer"><span>♧</span> Progress, not perfection! ♡ <span className="footer-sparkle">✧</span></div>
          </section>
        </div>

        <section className="timetable-section" id="calendar" aria-labelledby="calendar-title">
          <div className="timetable-heading">
            <div><span className="insight-kicker">PLAN YOUR FOCUS TIME</span><h2 id="calendar-title">Calendar &amp; study timetable</h2></div>
            <button className="add-session-button" type="button" onClick={isSessionFormOpen ? () => setIsSessionFormOpen(false) : openNewSessionForm}>
              <span aria-hidden="true">{isSessionFormOpen ? '−' : '+'}</span>{isSessionFormOpen ? 'Close' : 'Add session'}
            </button>
          </div>
          <div className="timetable-grid">
            <section className="panel calendar-panel" aria-label="Session calendar">
              <div className="calendar-toolbar">
                <h3>{new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric' }).format(calendarMonth)}</h3>
                <div className="calendar-nav">
                  <button type="button" aria-label="Previous month" onClick={() => updateCalendarMonth(-1)}>‹</button>
                  <button type="button" aria-label="Next month" onClick={() => updateCalendarMonth(1)}>›</button>
                </div>
              </div>
              <div className="calendar-grid" role="grid" aria-label="Choose a date">
                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => <span className="calendar-weekday" key={day}>{day}</span>)}
                {calendarDays.map((date) => {
                  const dateKey = getDateKey(date)
                  const isCurrentMonth = date.getMonth() === calendarMonth.getMonth()
                  const isToday = dateKey === getDateKey()
                  return (
                    <button
                      className={`calendar-day${isCurrentMonth ? '' : ' is-outside'}${isToday ? ' is-today' : ''}${selectedCalendarDate === dateKey ? ' is-selected' : ''}${sessionDays.has(dateKey) ? ' has-session' : ''}`}
                      type="button"
                      role="gridcell"
                      aria-label={`${formatSessionDate(dateKey)}${sessionDays.has(dateKey) ? ', has study sessions' : ''}`}
                      aria-pressed={selectedCalendarDate === dateKey}
                      key={dateKey}
                      onClick={() => {
                        setSelectedCalendarDate(dateKey)
                        if (!isCurrentMonth) setCalendarMonth(new Date(date.getFullYear(), date.getMonth(), 1))
                      }}
                    >
                      <span>{date.getDate()}</span>{sessionDays.has(dateKey) && <i aria-hidden="true" />}
                    </button>
                  )
                })}
              </div>
              <div className="calendar-legend"><span><i /> Scheduled session</span><button type="button" onClick={() => setSelectedCalendarDate(null)}>Show upcoming</button></div>
            </section>

            <section className="panel session-panel" aria-labelledby="sessions-title">
              {isSessionFormOpen ? (
                <form className="session-form" onSubmit={saveSession}>
                  <div className="session-form-heading"><div><span className="insight-kicker">{editingSessionId ? 'UPDATE YOUR PLAN' : 'MAKE TIME FOR YOU'}</span><h3>{editingSessionId ? 'Edit session' : 'New study session'}</h3></div></div>
                  <label>Subject<select required value={sessionDraft.subject} onChange={(event) => setSessionDraft({ ...sessionDraft, subject: event.target.value })}>{subjects.map((subject) => <option key={subject.name} value={subject.name}>{subject.name}</option>)}</select></label>
                  <div className="session-form-row">
                    <label>Date<input required type="date" value={sessionDraft.date} onChange={(event) => setSessionDraft({ ...sessionDraft, date: event.target.value })} /></label>
                    <label>Start time<input required type="time" value={sessionDraft.startTime} onChange={(event) => setSessionDraft({ ...sessionDraft, startTime: event.target.value })} /></label>
                  </div>
                  <label>Duration<select value={sessionDraft.duration} onChange={(event) => setSessionDraft({ ...sessionDraft, duration: event.target.value })}>
                    <option value="25">25 minutes</option><option value="30">30 minutes</option><option value="45">45 minutes</option><option value="60">1 hour</option><option value="90">1 hour 30 minutes</option><option value="120">2 hours</option>
                  </select></label>
                  <div className="session-form-actions"><button className="save-task-button" type="submit">{editingSessionId ? 'Save changes' : 'Add to timetable'}</button><button className="cancel-session-button" type="button" onClick={() => { setIsSessionFormOpen(false); setEditingSessionId(null) }}>Cancel</button></div>
                </form>
              ) : (
                <>
                  <div className="session-list-heading"><div><span className="insight-kicker">YOUR STUDY PLAN</span><h3 id="sessions-title">{selectedCalendarDate ? formatSessionDate(selectedCalendarDate) : 'Upcoming sessions'}</h3></div><span className="session-count">{visibleSessions.length}</span></div>
                  <div className="session-list">
                    {visibleSessions.map((session) => (
                      <article className="session-card" key={session.id}>
                        <div className="session-date-block"><strong>{new Date(`${session.date}T00:00:00`).getDate()}</strong><span>{new Intl.DateTimeFormat('en', { month: 'short' }).format(new Date(`${session.date}T00:00:00`))}</span></div>
                        <div className="session-details"><strong>{session.subject}</strong><span>{formatSessionTime(session.startTime)} <i>·</i> {formatDuration(session.duration)}</span></div>
                        <div className="session-actions"><button type="button" aria-label={`Edit ${session.subject} session`} onClick={() => editSession(session)}>✎</button><button type="button" aria-label={`Delete ${session.subject} session`} onClick={() => deleteSession(session.id)}>×</button></div>
                      </article>
                    ))}
                    {visibleSessions.length === 0 && <div className="sessions-empty"><span aria-hidden="true">◷</span><p>{selectedCalendarDate ? 'No sessions planned for this day.' : 'No upcoming sessions yet.'}</p><button type="button" onClick={openNewSessionForm}>Plan a study session <span aria-hidden="true">→</span></button></div>}
                  </div>
                </>
              )}
            </section>
          </div>
        </section>

        <section className="insights-grid" aria-label="Study insights">
          <section className="panel weekly-panel" aria-labelledby="weekly-title">
            <div className="insight-heading">
              <div><span className="insight-kicker">YOUR CONSISTENCY</span><h2 id="weekly-title">Weekly study progress</h2></div>
              <div className="weekly-total"><strong>{(weeklyMinutes / 60).toFixed(1)}h</strong><span>this week</span></div>
            </div>
            <div className="weekly-chart" role="img" aria-label={`Study minutes over the last seven days: ${weeklyActivity.map((day) => `${day.label} ${day.minutes} minutes`).join(', ')}`}>
              <div className="chart-y-labels" aria-hidden="true"><span>{(maxDailyMinutes / 60).toFixed(1)}h</span><span>{(maxDailyMinutes / 120).toFixed(1)}h</span><span>0h</span></div>
              <div className="chart-plot">
                <div className="chart-gridlines" aria-hidden="true"><i /><i /><i /></div>
                {weeklyActivity.map((day) => {
                  const barHeight = day.minutes ? Math.max(7, (day.minutes / maxDailyMinutes) * 100) : 0
                  return (
                    <div className={`chart-day${day.dateKey === todayKey ? ' is-today' : ''}`} key={day.dateKey} title={`${day.label}: ${day.minutes} minutes`}>
                      <div className="chart-bar-wrap"><span className="chart-bar" style={{ height: `${barHeight}%` }} /></div>
                      <span className="chart-day-label">{day.label}</span>
                    </div>
                  )
                })}
              </div>
            </div>
            <p className="chart-caption"><span />Study time logged when you complete a task</p>
          </section>

          <div className="insight-stack">
            <section className="panel streak-panel" aria-labelledby="streak-title">
              <span className="streak-flame" aria-hidden="true">🔥</span>
              <div><span className="insight-kicker">KEEP SHOWING UP</span><h2 id="streak-title">Study streak</h2></div>
              <strong className="streak-count">{studyStreak}<small>{studyStreak === 1 ? 'day' : 'days'}</small></strong>
              <p>{studyStreak ? 'You’re building a great habit.' : 'Complete a task to start your streak.'}</p>
            </section>
            <section className="panel quote-panel" aria-labelledby="quote-title">
              <span className="quote-mark" aria-hidden="true">“</span>
              <div><span className="insight-kicker">A NOTE FOR TODAY</span><h2 id="quote-title">One focused hour today is a gift to the person you’re becoming.</h2><span className="quote-credit">YOUR STUDYMATE</span></div>
            </section>
          </div>
        </section>

        <section className="study-progress" id="progress" aria-labelledby="progress-title">
          <span className="progress-medal">◕</span><h2 id="progress-title">Study Progress</h2>
          <div className="progress-track" role="progressbar" aria-label="Today's study progress" aria-valuenow={progress} aria-valuemin="0" aria-valuemax="100"><span style={{ width: `${progress}%` }} /></div>
          <strong className="progress-value">{progress}%</strong><span className="progress-cheer">Keep going! 🌟</span>
        </section>

        <AnalyticsSection tasks={tasks} studyMinutes={studyMinutes} studyLog={studyLog} focusSessions={focusSessions} />
        <PomodoroTimer focusSessions={focusSessions} onFocusSessionsChange={setFocusSessions} />
        <QuickNotes />
        <ProfileSettings key={`${profile.displayName}:${profile.studyFocus}:${profile.dailyGoal}:${profile.theme}`} profile={profile} status={profileStatus} onSave={saveProfile} />
      </main>
    </div>
  )
}

export default App