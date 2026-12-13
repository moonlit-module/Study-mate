export const focusStorageKey = 'studymate-focus-sessions'
export const notesStorageKey = 'studymate-notes'
export const profileStorageKey = 'studymate-profile'

export const defaultProfile = {
  displayName: 'Student',
  studyFocus: '',
  dailyGoal: 10,
  theme: 'violet',
}

export function dateKey(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function isValidDateKey(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00`)
  return !Number.isNaN(date.getTime()) && dateKey(date) === value
}

export function loadFocusSessions() {
  try {
    const savedSessions = JSON.parse(localStorage.getItem(focusStorageKey))
    if (!Array.isArray(savedSessions)) return []
    return savedSessions
      .filter((session) => session && typeof session === 'object')
      .map((session, index) => {
        const minutes = Number(session.minutes)
        return {
          id: typeof session.id === 'string' || typeof session.id === 'number' ? session.id : `focus-${index}`,
          date: isValidDateKey(session.date) ? session.date : dateKey(new Date()),
          minutes: Number.isFinite(minutes) ? Math.max(1, Math.min(1440, minutes)) : 25,
        }
      })
  } catch {
    return []
  }
}

export function loadProfile() {
  try {
    const savedProfile = JSON.parse(localStorage.getItem(profileStorageKey))
    if (!savedProfile || typeof savedProfile !== 'object' || Array.isArray(savedProfile)) return { ...defaultProfile }
    return {
      displayName: String(savedProfile.displayName || defaultProfile.displayName),
      studyFocus: String(savedProfile.studyFocus || ''),
      dailyGoal: Math.min(16, Math.max(1, Number(savedProfile.dailyGoal) || defaultProfile.dailyGoal)),
      theme: ['violet', 'blue', 'pink'].includes(savedProfile.theme) ? savedProfile.theme : 'violet',
    }
  } catch {
    return { ...defaultProfile }
  }
}

export function loadNotes() {
  try {
    const savedNotes = JSON.parse(localStorage.getItem(notesStorageKey))
    return Array.isArray(savedNotes)
      ? savedNotes.filter((note) => note && typeof note === 'object' && !Array.isArray(note)).map((note, index) => {
        const updatedAt = new Date(note.updatedAt)
        return {
          id: typeof note.id === 'string' || typeof note.id === 'number' ? note.id : `note-${index}`,
          title: String(note.title || ''),
          subject: String(note.subject || 'Java'),
          content: String(note.content || ''),
          updatedAt: Number.isNaN(updatedAt.getTime()) ? new Date().toISOString() : updatedAt.toISOString(),
        }
      })
      : []
  } catch {
    return []
  }
}
