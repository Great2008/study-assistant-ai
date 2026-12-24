import { useEffect, useState } from 'react'
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { isSupabaseConfigured, supabase } from './lib/supabase'
import { checkHostedService, generateHostedAnswer } from './lib/hostedModel'
import nigerianCurriculum from './data/nigerian-curriculum.json'

function splitDocumentIntoChunks(source, maxLength = 1200, overlap = 180) {
  const text = (source || '').replace(/\r/g, '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, 240000)
  const chunks = []
  let start = 0
  while (start < text.length && chunks.length < 250) {
    let end = Math.min(start + maxLength, text.length)
    if (end < text.length) {
      const boundary = text.lastIndexOf(' ', end)
      if (boundary > start + Math.floor(maxLength * 0.65)) end = boundary
    }
    const content = text.slice(start, end).trim()
    if (content.length > 30) chunks.push(content)
    if (end >= text.length) break
    start = Math.max(end - overlap, start + 1)
  }
  return chunks
}

async function extractDocumentText(fileBlob, fileName = '', fileType = '') {
  const isPdf = fileType === 'application/pdf' || (fileName || '').toLowerCase().endsWith('.pdf')
  if (!isPdf) return await fileBlob.text()

  const pdfjsLib = await import('pdfjs-dist')
  pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl
  const pdf = await pdfjsLib.getDocument({
    data: new Uint8Array(await fileBlob.arrayBuffer()),
    isEvalSupported: false,
  }).promise
  const pageTexts = []
  const pageLimit = Math.min(pdf.numPages, 100)
  for (let pageNumber = 1; pageNumber <= pageLimit; pageNumber += 1) {
    const page = await pdf.getPage(pageNumber)
    const content = await page.getTextContent()
    pageTexts.push(content.items.map((item) => item.str || '').join(' '))
  }
  return pageTexts.join('\n\n')
}

const retrievalStopWords = new Set(['about','after','again','also','and','are','because','before','being','between','could','does','from','have','into','just','more','most','other','over','same','should','some','such','than','that','their','them','then','there','these','they','this','those','through','under','very','what','when','where','which','while','with','would','your','you','the','for','was','were','will','how','why','can','who','not'])


const roleLabels = {
  student: 'Student',
  teacher: 'Teacher',
  admin: 'Administrator',
}

export default function App() {
  const [user, setUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [profileLoading, setProfileLoading] = useState(false)
  const [mode, setMode] = useState('signin')
  const [recoveryMode, setRecoveryMode] = useState(false)
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const [sessions, setSessions] = useState([])
  const [selectedSession, setSelectedSession] = useState(null)
  const [chatMessages, setChatMessages] = useState([])
  const [sessionLoading, setSessionLoading] = useState(false)
  const [chatLoading, setChatLoading] = useState(false)
  const [draftMessage, setDraftMessage] = useState('')
  const [workspaceNotice, setWorkspaceNotice] = useState('')
  const [adminProfiles, setAdminProfiles] = useState([])
  const [adminLoading, setAdminLoading] = useState(false)
  const [adminSearch, setAdminSearch] = useState('')
  const [adminRoleFilter, setAdminRoleFilter] = useState('all')
  const [roleBusyId, setRoleBusyId] = useState(null)
  const [adminNotice, setAdminNotice] = useState('')
  const [adminError, setAdminError] = useState('')
  const [courses, setCourses] = useState([])
  const [coursesLoading, setCoursesLoading] = useState(false)
  const [courseBusy, setCourseBusy] = useState(false)
  const [courseNotice, setCourseNotice] = useState('')
  const [courseError, setCourseError] = useState('')
  const [courseSearch, setCourseSearch] = useState('')
  const [courseStatusFilter, setCourseStatusFilter] = useState('all')
  const [courseFormOpen, setCourseFormOpen] = useState(false)
  const [editingCourseId, setEditingCourseId] = useState(null)
  const [courseTitle, setCourseTitle] = useState('')
  const [courseDescription, setCourseDescription] = useState('')
  const [courseSubject, setCourseSubject] = useState('')
  const [courseLevel, setCourseLevel] = useState('')
  const [courseTeacherId, setCourseTeacherId] = useState('')
  const [courseStatus, setCourseStatus] = useState('draft')
  const [courseEnrollments, setCourseEnrollments] = useState({})
  const [studentCourses, setStudentCourses] = useState([])
  const [myEnrollments, setMyEnrollments] = useState([])
  const [studentCoursesLoading, setStudentCoursesLoading] = useState(false)
  const [enrollingCourseId, setEnrollingCourseId] = useState(null)
  const [studentCourseNotice, setStudentCourseNotice] = useState('')
  const [studentCourseError, setStudentCourseError] = useState('')
  const [materials, setMaterials] = useState([])
  const [materialsLoading, setMaterialsLoading] = useState(false)
  const [materialBusy, setMaterialBusy] = useState(false)
  const [materialNotice, setMaterialNotice] = useState('')
  const [materialError, setMaterialError] = useState('')
  const [materialFormOpen, setMaterialFormOpen] = useState(false)
  const [materialTitle, setMaterialTitle] = useState('')
  const [materialDescription, setMaterialDescription] = useState('')
  const [materialCourseId, setMaterialCourseId] = useState('')
  const [materialScope, setMaterialScope] = useState('private')
  const [materialStatus, setMaterialStatus] = useState('draft')
  const [materialFile, setMaterialFile] = useState(null)
  const [materialSearch, setMaterialSearch] = useState('')
  const [materialFilter, setMaterialFilter] = useState('all')
  const [materialActionId, setMaterialActionId] = useState(null)
  const [readingMaterial, setReadingMaterial] = useState(null)
  const [materialProgress, setMaterialProgress] = useState([])
  const [progressBusyId, setProgressBusyId] = useState(null)
  const [indexBusyId, setIndexBusyId] = useState(null)
  const [documentChunks, setDocumentChunks] = useState([])
  const [retrievedSources, setRetrievedSources] = useState([])
  const [retrievalQuery, setRetrievalQuery] = useState('')
  const [modelStatus, setModelStatus] = useState('not_loaded')
  const [modelNotice, setModelNotice] = useState('')
  const [modelBusy, setModelBusy] = useState(false)
  const [modelSettingsOpen, setModelSettingsOpen] = useState(true)

  useEffect(() => {
    if (!supabase) {
      setAuthLoading(false)
      return undefined
    }

    let alive = true

    supabase.auth.getSession().then(({ data, error }) => {
      if (!alive) return
      if (error) setErrorMessage(error.message)
      setUser(data?.session?.user ?? null)
      setAuthLoading(false)
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        if (event === 'PASSWORD_RECOVERY') setRecoveryMode(true)
        setUser(session?.user ?? null)
        setMessage('')
        setErrorMessage('')
      },
    )

    return () => {
      alive = false
      subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    if (!user || !supabase) {
      setProfile(null)
      return undefined
    }

    let alive = true
    setProfileLoading(true)

    supabase
      .from('profiles')
      .select('id, full_name, role')
      .eq('id', user.id)
      .single()
      .then(({ data, error }) => {
        if (!alive) return
        if (error) {
          setErrorMessage(
            error.code === 'PGRST116'
              ? 'Your profile is still being created. Please refresh in a moment.'
              : error.message,
          )
        } else {
          setProfile(data)
        }
        setProfileLoading(false)
      })

    return () => {
      alive = false
    }
  }, [user])

  async function handleSubmit(event) {
    event.preventDefault()
    setBusy(true)
    setMessage('')
    setErrorMessage('')

    try {
      if (recoveryMode) {
        const { error } = await supabase.auth.updateUser({ password })
        if (error) throw error
        setRecoveryMode(false)
        setMode('signin')
        setPassword('')
        setMessage('Your password has been updated. You can now continue securely.')
      } else if (mode === 'signup') {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: { full_name: fullName.trim() },
            emailRedirectTo: window.location.origin,
          },
        })

        if (error) throw error

        if (data.session) {
          setMessage('Your account has been created successfully.')
        } else {
          setMessage('Account created. Check your email for the confirmation link, then sign in.')
          setMode('signin')
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        })
        if (error) throw error
      }
    } catch (error) {
      setErrorMessage(error.message || 'Something went wrong. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  async function handlePasswordReset() {
    if (!email.trim()) {
      setErrorMessage('Enter your email address first.')
      return
    }

    setBusy(true)
    setMessage('')
    setErrorMessage('')

    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: window.location.origin,
    })

    if (error) setErrorMessage(error.message)
    else setMessage('If an account exists for that email, a password-reset link has been sent.')
    setBusy(false)
  }

  async function handleSignOut() {
    setBusy(true)
    const { error } = await supabase.auth.signOut()
    if (error) setErrorMessage(error.message)
    setBusy(false)
  }

  useEffect(() => {
    if (!user || !supabase) {
      setSessions([])
      setSelectedSession(null)
      return undefined
    }

    let alive = true
    setSessionLoading(true)
    supabase
      .from('study_sessions')
      .select('id, title, subject, status, started_at')
      .eq('user_id', user.id)
      .order('started_at', { ascending: false })
      .then(({ data, error }) => {
        if (!alive) return
        if (error) setWorkspaceNotice(error.message)
        else {
          setSessions(data || [])
          if (data?.length) setSelectedSession((current) => current || data[0])
        }
        setSessionLoading(false)
      })

    return () => { alive = false }
  }, [user])

  useEffect(() => {
    if (!selectedSession || !supabase) {
      setChatMessages([])
      setRetrievedSources([])
      setRetrievalQuery('')
      return undefined
    }
    setRetrievedSources([])
    setRetrievalQuery('')

    let alive = true
    setChatLoading(true)
    supabase
      .from('chat_messages')
      .select('id, role, content, created_at')
      .eq('session_id', selectedSession.id)
      .order('created_at', { ascending: true })
      .then(({ data, error }) => {
        if (!alive) return
        if (error) setWorkspaceNotice(error.message)
        else setChatMessages(data || [])
        setChatLoading(false)
      })

    return () => { alive = false }
  }, [selectedSession])

  async function loadAdminProfiles() {
    if (!supabase || profile?.role !== 'admin') return
    setAdminLoading(true)
    setAdminError('')
    const { data, error } = await supabase
      .from('profiles')
      .select('id, full_name, role, created_at')
      .order('created_at', { ascending: false })
      .limit(250)
    if (error) setAdminError(error.message)
    else setAdminProfiles(data || [])
    setAdminLoading(false)
  }

  useEffect(() => {
    if (profile?.role === 'admin') loadAdminProfiles()
    else setAdminProfiles([])
  }, [profile?.role])

  async function changeUserRole(targetUserId, nextRole) {
    if (!supabase || !user || targetUserId === user.id && nextRole !== 'admin') return
    setRoleBusyId(targetUserId)
    setAdminNotice('')
    setAdminError('')
    const { error } = await supabase.rpc('admin_set_profile_role', {
      p_user_id: targetUserId,
      p_role: nextRole,
    })
    if (error) {
      setAdminError(error.message)
    } else {
      setAdminProfiles((current) => current.map((item) =>
        item.id === targetUserId ? { ...item, role: nextRole } : item
      ))
      setAdminNotice('User role updated successfully.')
    }
    setRoleBusyId(null)
  }

  const filteredAdminProfiles = adminProfiles.filter((item) => {
    const query = adminSearch.trim().toLowerCase()
    const matchesSearch = !query || (item.full_name || '').toLowerCase().includes(query) || item.id.toLowerCase().includes(query)
    const matchesRole = adminRoleFilter === 'all' || item.role === adminRoleFilter
    return matchesSearch && matchesRole
  })

  async function loadCourses() {
    if (!supabase || !user || !['admin', 'teacher'].includes(profile?.role)) return
    setCoursesLoading(true)
    setCourseError('')
    const { data, error } = await supabase
      .from('courses')
      .select('id, title, description, subject, level, teacher_id, status, created_at, updated_at')
      .order('updated_at', { ascending: false })
      .limit(200)
    if (error) {
      setCourseError(error.message)
      setCoursesLoading(false)
      return
    }
    setCourses(data || [])
    const ids = (data || []).map((item) => item.id)
    if (ids.length) {
      const { data: enrollments, error: enrollmentError } = await supabase
        .from('course_enrollments')
        .select('course_id')
        .in('course_id', ids)
      if (!enrollmentError) {
        const counts = {}
        ;(enrollments || []).forEach((item) => { counts[item.course_id] = (counts[item.course_id] || 0) + 1 })
        setCourseEnrollments(counts)
      }
    } else setCourseEnrollments({})
    setCoursesLoading(false)
  }

  useEffect(() => {
    if (profile?.role === 'admin' || profile?.role === 'teacher') loadCourses()
    else setCourses([])
  }, [profile?.role, user?.id])

  function resetCourseForm() {
    setEditingCourseId(null)
    setCourseTitle('')
    setCourseDescription('')
    setCourseSubject('')
    setCourseLevel('')
    setCourseTeacherId('')
    setCourseStatus('draft')
    setCourseFormOpen(false)
    setCourseError('')
  }

  function openCourseForm(course = null) {
    setEditingCourseId(course?.id || null)
    setCourseTitle(course?.title || '')
    setCourseDescription(course?.description || '')
    setCourseSubject(course?.subject || '')
    setCourseLevel(course?.level || '')
    setCourseTeacherId(course?.teacher_id || (profile?.role === 'teacher' ? user.id : ''))
    setCourseStatus(course?.status || 'draft')
    setCourseError('')
    setCourseNotice('')
    setCourseFormOpen(true)
  }

  async function saveCourse(event) {
    event.preventDefault()
    if (!courseTitle.trim()) {
      setCourseError('Enter a course title.')
      return
    }
    setCourseBusy(true)
    setCourseError('')
    setCourseNotice('')
    const payload = {
      title: courseTitle.trim(),
      description: courseDescription.trim() || null,
      subject: courseSubject.trim() || null,
      level: courseLevel.trim() || null,
      status: courseStatus,
      teacher_id: profile?.role === 'admin' ? (courseTeacherId || null) : user.id,
    }
    const query = editingCourseId
      ? supabase.from('courses').update(payload).eq('id', editingCourseId)
      : supabase.from('courses').insert(payload)
    const { error } = await query
    if (error) setCourseError(error.message)
    else {
      setCourseNotice(editingCourseId ? 'Course updated.' : 'Course created.')
      resetCourseForm()
      await loadCourses()
    }
    setCourseBusy(false)
  }

  async function setCoursePublication(course, nextStatus) {
    setCourseBusy(true)
    setCourseError('')
    setCourseNotice('')
    const { error } = await supabase
      .from('courses')
      .update({ status: nextStatus })
      .eq('id', course.id)
    if (error) setCourseError(error.message)
    else {
      setCourseNotice(nextStatus === 'published' ? 'Course published and available to students.' : 'Course moved to draft.')
      await loadCourses()
    }
    setCourseBusy(false)
  }

  const visibleCourses = courses.filter((course) => {
    const query = courseSearch.trim().toLowerCase()
    const matchesSearch = !query || [course.title, course.subject, course.level].some((value) => (value || '').toLowerCase().includes(query))
    const matchesStatus = courseStatusFilter === 'all' || course.status === courseStatusFilter
    return matchesSearch && matchesStatus
  })

  async function loadStudentCourses() {
    if (!supabase || !user || profile?.role !== 'student') return
    setStudentCoursesLoading(true)
    setStudentCourseError('')
    const [{ data: available, error: availableError }, { data: enrolled, error: enrolledError }] = await Promise.all([
      supabase.from('courses').select('id, title, description, subject, level, teacher_id, status, created_at').eq('status', 'published').order('created_at', { ascending: false }).limit(100),
      supabase.from('course_enrollments').select('course_id, enrolled_at').eq('student_id', user.id).order('enrolled_at', { ascending: false }),
    ])
    if (availableError) setStudentCourseError(availableError.message)
    else setStudentCourses(available || [])
    if (enrolledError) setStudentCourseError((current) => current || enrolledError.message)
    else setMyEnrollments(enrolled || [])
    setStudentCoursesLoading(false)
  }

  useEffect(() => {
    if (profile?.role === 'student') loadStudentCourses()
    else {
      setStudentCourses([])
      setMyEnrollments([])
    }
  }, [profile?.role, user?.id])

  async function enrollInCourse(courseId) {
    if (!supabase || !user) return
    setEnrollingCourseId(courseId)
    setStudentCourseNotice('')
    setStudentCourseError('')
    const { error } = await supabase.from('course_enrollments').insert({
      course_id: courseId,
      student_id: user.id,
    })
    if (error) {
      setStudentCourseError(error.code === '23505' ? 'You are already enrolled in this course.' : error.message)
    } else {
      setMyEnrollments((current) => [{ course_id: courseId, enrolled_at: new Date().toISOString() }, ...current])
      setStudentCourseNotice('You are now enrolled in this course.')
    }
    setEnrollingCourseId(null)
  }

  const enrolledCourseIds = new Set(myEnrollments.map((item) => item.course_id))

  async function loadMaterials() {
    if (!supabase || !user) return
    setMaterialsLoading(true)
    setMaterialError('')
    const { data, error } = await supabase
      .from('study_materials')
      .select('id, owner_id, course_id, title, description, file_name, file_type, file_size, storage_path, access_scope, status, index_status, indexed_at, index_error, extracted_characters, created_at')
      .order('updated_at', { ascending: false })
      .limit(200)
    if (error) setMaterialError(error.message)
    else setMaterials(data || [])
    setMaterialsLoading(false)
  }

  useEffect(() => {
    if (user?.id && profile?.role) loadMaterials()
    else {
      setMaterials([])
      setMaterialProgress([])
    }
  }, [user?.id, profile?.role])

  async function loadDocumentChunks() {
    if (!supabase || !user) return
    const { data, error } = await supabase
      .from('document_chunks')
      .select('id, material_id, chunk_index, content')
      .order('chunk_index', { ascending: true })
      .limit(1000)
    if (error) setMaterialError(error.message)
    else setDocumentChunks(data || [])
  }

  useEffect(() => {
    if (user?.id && materials.length) loadDocumentChunks()
    else setDocumentChunks([])
  }, [user?.id, materials.length, materials.map((item) => item.id).join('|')])

  const materialById = new Map(materials.map((item) => [item.id, item]))
  const chunkCountByMaterial = documentChunks.reduce((counts, chunk) => {
    counts[chunk.material_id] = (counts[chunk.material_id] || 0) + 1
    return counts
  }, {})

  function rankRelevantChunks(question) {
    const terms = [...new Set((question.toLowerCase().match(/[a-z0-9]{3,}]+/g) || []).filter((term) => !retrievalStopWords.has(term)))]
    if (!terms.length) return []

    const materialMatches = documentChunks
      .map((chunk) => {
        const material = materialById.get(chunk.material_id)
        if (!material || material.index_status !== 'indexed') return null
        const body = chunk.content.toLowerCase()
        let score = 0
        terms.forEach((term) => {
          const occurrences = body.split(term).length - 1
          score += Math.min(occurrences, 4)
        })
        const phrase = question.toLowerCase().trim()
        if (phrase.length > 8 && body.includes(phrase)) score += 8
        return score > 0 ? { ...chunk, title: material.title, score, source_type: 'course_material' } : null
      })
      .filter(Boolean)

    const curriculumEntries = []
    for (const level of nigerianCurriculum.levels) {
      const subjects = (level.subjects || []).map((subject) => {
        const details = [subject.name, subject.group, subject.note, subject.eligibility, subject.optional ? 'optional subject' : ''].filter(Boolean).join(' — ')
        return details
      })
      const groups = (level.subjectGroups || []).map((group) => group.name + ': ' + group.subjects.join(', '))
      const core = level.coreSubjects ? ['Core and compulsory subjects: ' + level.coreSubjects.join(', ')] : []
      const trades = level.tradeOptions ? ['Approved trade options: ' + level.tradeOptions.join('; ')] : []
      const content = [
        'Nigeria national curriculum. Authority: ' + nigerianCurriculum.metadata.authority + '. Version: ' + nigerianCurriculum.metadata.version + '.',
        'Education level: ' + level.name + '. Classes: ' + level.classes.join(', ') + '.',
        ...subjects,
        ...groups,
        ...core,
        ...trades,
        level.note || ''
      ].filter(Boolean).join('\n')
      curriculumEntries.push({
        id: 'nigerian-curriculum-' + level.id,
        material_id: 'nigerian-curriculum',
        chunk_index: curriculumEntries.length,
        title: 'Nigeria Curriculum — ' + level.name,
        content,
        source_type: 'national_curriculum'
      })
    }

    curriculumEntries.push({
      id: 'nigerian-curriculum-examinations',
      material_id: 'nigerian-curriculum',
      chunk_index: curriculumEntries.length,
      title: 'Nigeria — National Examinations and Admission',
      content: nigerianCurriculum.examinationFamilies.map((item) => item.name + ' — ' + item.level + '. ' + item.note).join('\n'),
      source_type: 'national_curriculum'
    })

    const curriculumMatches = curriculumEntries.map((entry) => {
      const body = (entry.title + '\n' + entry.content).toLowerCase()
      let score = 0
      terms.forEach((term) => {
        const occurrences = body.split(term).length - 1
        score += Math.min(occurrences, 4)
      })
      const phrase = question.toLowerCase().trim()
      if (phrase.length > 8 && body.includes(phrase)) score += 8
      return score > 0 ? { ...entry, score } : null
    }).filter(Boolean)

    return [...materialMatches, ...curriculumMatches]
      .sort((a, b) => b.score - a.score)
      .slice(0, 4)
      .map(({ id, material_id, chunk_index, title, content, source_type }) => ({
        id, material_id, chunk_index, title, content, source_type
      }))
  }


  async function loadMaterialProgress() {
    if (!supabase || !user) return
    const { data, error } = await supabase
      .from('material_progress')
      .select('id, material_id, completed, completed_at, updated_at')
      .eq('user_id', user.id)
    if (error) setMaterialError(error.message)
    else setMaterialProgress(data || [])
  }

  useEffect(() => {
    if (user?.id && profile?.role) loadMaterialProgress()
    else setMaterialProgress([])
  }, [user?.id, profile?.role])

  async function toggleMaterialProgress(material) {
    if (!supabase || !user) return
    const current = materialProgress.find((item) => item.material_id === material.id)
    const completed = !current?.completed
    setProgressBusyId(material.id)
    setMaterialError('')
    setMaterialNotice('')
    const now = new Date().toISOString()
    const payload = {
      user_id: user.id,
      material_id: material.id,
      completed,
      completed_at: completed ? now : null,
      updated_at: now,
    }
    const { data, error } = await supabase
      .from('material_progress')
      .upsert(payload, { onConflict: 'user_id,material_id' })
      .select('id, material_id, completed, completed_at, updated_at')
      .single()
    if (error) setMaterialError(error.message)
    else {
      setMaterialProgress((items) => [
        ...items.filter((item) => item.material_id !== material.id),
        data,
      ])
      setMaterialNotice(completed ? 'Lesson marked as complete.' : 'Lesson marked as not complete.')
    }
    setProgressBusyId(null)
  }

  const progressByMaterial = new Map(materialProgress.map((item) => [item.material_id, item]))
  const courseProgress = materials
    .filter((item) => item.access_scope === 'course' && item.status === 'published' && item.course_id)
    .reduce((groups, item) => {
      if (!groups[item.course_id]) groups[item.course_id] = { total: 0, completed: 0, title: courses.find((course) => course.id === item.course_id)?.title || studentCourses.find((course) => course.id === item.course_id)?.title || 'Course' }
      groups[item.course_id].total += 1
      if (progressByMaterial.get(item.id)?.completed) groups[item.course_id].completed += 1
      return groups
    }, {})

  function resetMaterialForm() {
    setMaterialFormOpen(false)
    setMaterialTitle('')
    setMaterialDescription('')
    setMaterialCourseId('')
    setMaterialScope('private')
    setMaterialStatus('draft')
    setMaterialFile(null)
    setMaterialError('')
  }

  async function indexMaterial(material, fileOverride = null) {
    if (!supabase || !material?.id) return
    setIndexBusyId(material.id)
    setMaterialError('')
    setMaterialNotice('')
    setMaterials((items) => items.map((item) => item.id === material.id ? { ...item, index_status: 'processing', index_error: null } : item))

    try {
      const { error: statusError } = await supabase
        .from('study_materials')
        .update({ index_status: 'processing', index_error: null })
        .eq('id', material.id)
      if (statusError) throw statusError

      let extractedText = ''
      if (fileOverride) {
        extractedText = await extractDocumentText(fileOverride, material.file_name, material.file_type)
      } else if (material.storage_path) {
        const { data: fileBlob, error: downloadError } = await supabase.storage
          .from('study-documents')
          .download(material.storage_path)
        if (downloadError) throw downloadError
        extractedText = await extractDocumentText(fileBlob, material.file_name, material.file_type)
      } else {
        extractedText = [material.title, material.description].filter(Boolean).join('\n\n')
      }

      extractedText = extractedText.replace(/\u0000/g, '').trim().slice(0, 240000)
      if (extractedText.length < 30) {
        throw new Error('No readable text was found. This may be a scanned/image-only PDF; OCR is not included in this free version.')
      }

      const chunks = splitDocumentIntoChunks(extractedText)
      if (!chunks.length) throw new Error('The document did not contain enough readable text to index.')

      const { error: deleteError } = await supabase
        .from('document_chunks')
        .delete()
        .eq('material_id', material.id)
      if (deleteError) throw deleteError

      for (let offset = 0; offset < chunks.length; offset += 40) {
        const batch = chunks.slice(offset, offset + 40).map((content, index) => ({
          material_id: material.id,
          chunk_index: offset + index,
          content,
        }))
        const { error: insertError } = await supabase.from('document_chunks').insert(batch)
        if (insertError) throw insertError
      }

      const { error: completeError } = await supabase
        .from('study_materials')
        .update({
          index_status: 'indexed',
          indexed_at: new Date().toISOString(),
          index_error: null,
          extracted_characters: extractedText.length,
        })
        .eq('id', material.id)
      if (completeError) throw completeError

      setMaterials((items) => items.map((item) => item.id === material.id
        ? { ...item, index_status: 'indexed', indexed_at: new Date().toISOString(), index_error: null, extracted_characters: extractedText.length }
        : item))
      setMaterialNotice(`Indexed ${chunks.length} searchable passages from “${material.title}”.`)
      await loadDocumentChunks()
    } catch (error) {
      const reason = error.message || 'Document indexing failed.'
      await supabase.from('document_chunks').delete().eq('material_id', material.id)
      await supabase.from('study_materials')
        .update({ index_status: 'failed', index_error: reason.slice(0, 500) })
        .eq('id', material.id)
      setMaterials((items) => items.map((item) => item.id === material.id ? { ...item, index_status: 'failed', index_error: reason } : item))
      setMaterialError(reason)
    } finally {
      setIndexBusyId(null)
    }
  }

  async function saveMaterial(event) {
    event.preventDefault()
    if (!supabase || !user) return
    const isEducator = profile?.role === 'teacher' || profile?.role === 'admin'
    const scope = isEducator ? materialScope : 'private'
    const status = isEducator ? materialStatus : 'draft'
    if (!materialTitle.trim()) {
      setMaterialError('Enter a title for this learning resource.')
      return
    }
    if (scope === 'course' && !materialCourseId) {
      setMaterialError('Choose a course for this resource.')
      return
    }
    if (materialFile) {
      const allowed = ['application/pdf', 'text/plain', 'text/markdown']
      if (!allowed.includes(materialFile.type)) {
        setMaterialError('Choose a PDF, TXT or Markdown file.')
        return
      }
      if (materialFile.size > 8 * 1024 * 1024) {
        setMaterialError('This file is larger than the 8 MB upload limit.')
        return
      }
    }

    setMaterialBusy(true)
    setMaterialError('')
    setMaterialNotice('')
    let storagePath = null
    try {
      if (materialFile) {
        const safeName = materialFile.name.replace(/[^a-zA-Z0-9._-]/g, '-').slice(-100)
        storagePath = `${user.id}/${crypto.randomUUID()}-${safeName}`
        const { error: uploadError } = await supabase.storage
          .from('study-documents')
          .upload(storagePath, materialFile, { contentType: materialFile.type, upsert: false })
        if (uploadError) throw uploadError
      }

      const { data: insertedMaterial, error: insertError } = await supabase
        .from('study_materials')
        .insert({
          owner_id: user.id,
          course_id: scope === 'course' ? materialCourseId : null,
          title: materialTitle.trim(),
          description: materialDescription.trim() || null,
          file_name: materialFile?.name || null,
          file_type: materialFile?.type || null,
          file_size: materialFile?.size || null,
          storage_path: storagePath,
          access_scope: scope,
          status,
        })
        .select('id')
        .single()
      if (insertError) {
        if (storagePath) await supabase.storage.from('study-documents').remove([storagePath])
        throw insertError
      }

      const fileToIndex = materialFile
      const savedMaterial = {
        id: insertedMaterial.id,
        owner_id: user.id,
        course_id: scope === 'course' ? materialCourseId : null,
        title: materialTitle.trim(),
        description: materialDescription.trim() || null,
        file_name: fileToIndex?.name || null,
        file_type: fileToIndex?.type || null,
        storage_path: storagePath,
      }
      setMaterialNotice('Learning resource saved. Preparing its searchable text…')
      resetMaterialForm()
      await loadMaterials()
      await indexMaterial(savedMaterial, fileToIndex)
    } catch (error) {
      setMaterialError(error.message || 'Unable to save this learning resource.')
    } finally {
      setMaterialBusy(false)
    }
  }

  async function openMaterial(material) {
    if (!material.storage_path) {
      setMaterialNotice('This is a text lesson. Its content is shown in the description.')
      return
    }
    setMaterialActionId(material.id)
    setMaterialError('')
    const { data, error } = await supabase.storage
      .from('study-documents')
      .createSignedUrl(material.storage_path, 300)
    if (error) setMaterialError(error.message)
    else window.open(data.signedUrl, '_blank', 'noopener,noreferrer')
    setMaterialActionId(null)
  }

  async function toggleMaterialPublication(material) {
    const nextStatus = material.status === 'published' ? 'draft' : 'published'
    setMaterialActionId(material.id)
    setMaterialError('')
    setMaterialNotice('')
    const { error } = await supabase
      .from('study_materials')
      .update({ status: nextStatus })
      .eq('id', material.id)
    if (error) setMaterialError(error.message)
    else {
      setMaterials((current) => current.map((item) => item.id === material.id ? { ...item, status: nextStatus } : item))
      setMaterialNotice(nextStatus === 'published' ? 'Resource published.' : 'Resource moved back to draft.')
    }
    setMaterialActionId(null)
  }

  async function removeMaterial(material) {
    if (!window.confirm(`Remove "${material.title}" from your library?`)) return
    setMaterialActionId(material.id)
    setMaterialError('')
    setMaterialNotice('')
    if (material.storage_path) {
      const { error: storageError } = await supabase.storage.from('study-documents').remove([material.storage_path])
      if (storageError) {
        setMaterialError(storageError.message)
        setMaterialActionId(null)
        return
      }
    }
    const { error } = await supabase.from('study_materials').delete().eq('id', material.id)
    if (error) setMaterialError(error.message)
    else {
      setMaterials((current) => current.filter((item) => item.id !== material.id))
      setMaterialNotice('Learning resource removed.')
    }
    setMaterialActionId(null)
  }

  const visibleMaterials = materials.filter((item) => {
    const query = materialSearch.trim().toLowerCase()
    const matchesSearch = !query || [item.title, item.description, item.file_name].some((value) => (value || '').toLowerCase().includes(query))
    const matchesFilter = materialFilter === 'all' || item.access_scope === materialFilter
    return matchesSearch && matchesFilter
  })

  async function createStudySession() {
    if (!user || !supabase) return
    setSessionLoading(true)
    setWorkspaceNotice('')
    const { data, error } = await supabase
      .from('study_sessions')
      .insert({ user_id: user.id, title: 'New study session', subject: null })
      .select('id, title, subject, status, started_at')
      .single()

    if (error) setWorkspaceNotice(error.message)
    else {
      setSessions((current) => [data, ...current])
      setSelectedSession(data)
      setChatMessages([])
    }
    setSessionLoading(false)
  }

  async function checkHostedModel() {
    setModelBusy(true)
    setModelNotice('Checking the self-hosted AI service…')
    setModelStatus('loading')
    try {
      const result = await checkHostedService()
      if (!result.ready) throw new Error(result.error || 'The AI service is not ready yet.')
      setModelStatus('ready')
      setModelNotice('Hosted model is ready. Questions will be processed by our self-hosted Qwen model.')
    } catch (error) {
      setModelStatus('error')
      setModelNotice(error.message || 'The hosted AI service is unavailable. It may be waking up.')
    } finally {
      setModelBusy(false)
    }
  }

  async function sendStudyMessage(event) {
    event.preventDefault()
    const text = draftMessage.trim()
    if (!text || !selectedSession || !user || !supabase) return

    setChatLoading(true)
    setWorkspaceNotice('')
    const { data, error } = await supabase
      .from('chat_messages')
      .insert({
        session_id: selectedSession.id,
        user_id: user.id,
        role: 'user',
        content: text,
      })
      .select('id, role, content, created_at')
      .single()

    if (error) {
      setWorkspaceNotice(error.message)
      setChatLoading(false)
      return
    }

    const sources = rankRelevantChunks(text)
    setChatMessages((current) => [...current, data])
    setRetrievalQuery(text)
    setRetrievedSources(sources)
    setDraftMessage('')

    if (selectedSession.title === 'New study session') {
      const title = text.length > 46 ? text.slice(0, 43) + '…' : text
      const { data: updated } = await supabase
        .from('study_sessions')
        .update({ title })
        .eq('id', selectedSession.id)
        .select('id, title, subject, status, started_at')
        .single()
      if (updated) {
        setSelectedSession(updated)
        setSessions((current) => current.map((item) => item.id === updated.id ? updated : item))
      }
    }

    try {
      setModelBusy(true)
      setModelStatus('generating')
      setModelNotice('Sending your question to the self-hosted AI service…')
      const result = await generateHostedAnswer({ question: text, sources })
      const { data: savedAnswer, error: saveAnswerError } = await supabase
        .from('chat_messages')
        .insert({
          session_id: selectedSession.id,
          user_id: user.id,
          role: 'assistant',
          content: result.answer,
        })
        .select('id, role, content, created_at')
        .single()

      if (saveAnswerError) {
        setChatMessages((current) => [...current, {
          id: 'hosted-answer-' + Date.now(),
          role: 'assistant',
          content: result.answer,
          created_at: new Date().toISOString(),
          localOnly: true,
        }])
        setModelNotice('Answer generated by the hosted model, but it could not be saved to chat history: ' + saveAnswerError.message)
      } else {
        setChatMessages((current) => [...current, savedAnswer])
        setModelNotice('Answered by our self-hosted Qwen model using llama.cpp CPU inference.')
      }
      setModelStatus('ready')
    } catch (modelError) {
      setModelStatus('error')
      setModelNotice('Your question and source search were saved, but the model did not respond: ' + modelError.message)
    } finally {
      setModelBusy(false)
      setChatLoading(false)
    }
  }

  useEffect(() => {
    if (user?.id) checkHostedModel()
  }, [user?.id])

  if (!isSupabaseConfigured) {
    return (
      <main className="page-shell">
        <section className="panel setup-panel">
          <div className="brand-mark">SA</div>
          <p className="eyebrow">YOUR INTELLIGENT LEARNING COMPANION</p>
          <h1>Study Assistant AI</h1>
          <p className="muted">Supabase environment variables are missing. Add the project URL and publishable/anon key in Vercel, then redeploy.</p>
        </section>
      </main>
    )
  }

  if (authLoading) {
    return (
      <main className="page-shell">
        <div className="loading-card"><span className="loader" />Checking your session…</div>
      </main>
    )
  }

  if (user) {
    const role = profile?.role || 'student'
    const displayName = profile?.full_name || user.email?.split('@')[0] || 'Learner'

    return (
      <main className="page-shell dashboard-shell">
        <header className="topbar">
          <a className="wordmark" href="/" aria-label="Study Assistant AI home">
            <span className="brand-mark small">SA</span>
            <span>Study Assistant <b>AI</b></span>
          </a>
          <button className="button button-quiet" onClick={handleSignOut} disabled={busy}>
            {busy ? 'Please wait…' : 'Sign out'}
          </button>
        </header>

        <section className="welcome-panel">
          <div>
            <p className="eyebrow">YOUR LEARNING SPACE</p>
            <h1>Welcome, {displayName}.</h1>
            <p className="muted">Your next step towards understanding starts here.</p>
          </div>
          <div className="role-pill">{roleLabels[role] || 'Member'}</div>
        </section>

        {(errorMessage || message) && (
          <div className={errorMessage ? 'notice notice-error' : 'notice notice-success'}>
            {errorMessage || message}
          </div>
        )}

        {profileLoading ? (
          <div className="loading-card"><span className="loader" />Loading your profile…</div>
        ) : (
          <section className="dashboard-grid">
            <article className="feature-card feature-primary">
              <span className="feature-icon">✦</span>
              <p className="eyebrow">AI STUDY COMPANION</p>
              <h2>Learn with clarity.</h2>
              <p>Ask questions, explore concepts and build understanding with your study assistant.</p>
              <span className="coming-soon">Study workspace coming next</span>
            </article>
            <article className="feature-card">
              <span className="feature-icon">▤</span>
              <p className="eyebrow">YOUR LIBRARY</p>
              <h2>Study materials</h2>
              <p>Keep your learning resources organised and ready for revision.</p>
              <span className="coming-soon">Your learning library is ready below</span>
            </article>
            <article className="feature-card">
              <span className="feature-icon">◎</span>
              <p className="eyebrow">YOUR ACCOUNT</p>
              <h2>{roleLabels[role] || 'Member'} account</h2>
              <p>{user.email}</p>
              <span className="coming-soon">Account is active</span>
            </article>
            {role === 'admin' ? (
              <section className="admin-panel">
                <div className="admin-heading">
                  <div>
                    <p className="eyebrow">CONTROL CENTRE</p>
                    <h2>Administration</h2>
                    <p className="muted">Manage platform access and educator accounts.</p>
                  </div>
                  <button className="button button-quiet" onClick={loadAdminProfiles} disabled={adminLoading}>
                    {adminLoading ? 'Refreshing…' : '↻ Refresh'}
                  </button>
                </div>
                <div className="admin-stats">
                  <div><strong>{adminProfiles.length}</strong><span>Registered users</span></div>
                  <div><strong>{adminProfiles.filter((item) => item.role === 'student').length}</strong><span>Students</span></div>
                  <div><strong>{adminProfiles.filter((item) => item.role === 'teacher').length}</strong><span>Educators</span></div>
                  <div><strong>{adminProfiles.filter((item) => item.role === 'admin').length}</strong><span>Administrators</span></div>
                </div>
                <div className="admin-users-heading">
                  <div><h3>User & educator management</h3><p className="muted">Assign teaching access or change a member's role.</p></div>
                </div>
                {adminNotice && <div className="notice notice-success" role="status">{adminNotice}</div>}
                {adminError && <div className="notice notice-error" role="alert">{adminError}</div>}
                <div className="admin-filters">
                  <input value={adminSearch} onChange={(event) => setAdminSearch(event.target.value)} placeholder="Search name or user ID…" aria-label="Search users" />
                  <select value={adminRoleFilter} onChange={(event) => setAdminRoleFilter(event.target.value)} aria-label="Filter by role">
                    <option value="all">All roles</option>
                    <option value="student">Students</option>
                    <option value="teacher">Educators</option>
                    <option value="admin">Administrators</option>
                  </select>
                </div>
                {adminLoading && !adminProfiles.length ? (
                  <p className="muted small-copy">Loading registered users…</p>
                ) : filteredAdminProfiles.length ? (
                  <div className="admin-user-list">
                    {filteredAdminProfiles.map((member) => (
                      <div className="admin-user-row" key={member.id}>
                        <div className="admin-user-avatar">{(member.full_name || 'U').trim().charAt(0).toUpperCase()}</div>
                        <div className="admin-user-info">
                          <strong>{member.full_name || 'Unnamed user'}</strong>
                          <small>{member.id === user.id ? 'You · ' : ''}Joined {new Date(member.created_at).toLocaleDateString()}</small>
                        </div>
                        <span className={`admin-role-tag role-${member.role}`}>{roleLabels[member.role] || member.role}</span>
                        <select
                          aria-label={`Change role for ${member.full_name || 'user'}`}
                          value={member.role}
                          disabled={roleBusyId === member.id || (member.id === user.id && member.role === 'admin')}
                          onChange={(event) => changeUserRole(member.id, event.target.value)}
                        >
                          <option value="student">Student</option>
                          <option value="teacher">Educator</option>
                          <option value="admin">Administrator</option>
                        </select>
                        {roleBusyId === member.id && <span className="role-saving">Saving…</span>}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="muted admin-empty">No users match this search.</p>
                )}
                <p className="admin-footnote">For security, role changes are verified by the database. You cannot remove your own administrator access here. User email addresses are intentionally not displayed in this directory.</p>
              </section>
            ) : null}
            {role === 'student' ? (
              <section className="student-catalog-panel">
                <div className="courses-heading">
                  <div>
                    <p className="eyebrow">LEARNING CATALOGUE</p>
                    <h2>Explore courses</h2>
                    <p className="muted">Discover published courses and join the ones you want to study.</p>
                  </div>
                  <button className="button button-quiet" onClick={loadStudentCourses} disabled={studentCoursesLoading}>↻ Refresh</button>
                </div>
                {studentCourseNotice && <div className="notice notice-success" role="status">{studentCourseNotice}</div>}
                {studentCourseError && <div className="notice notice-error" role="alert">{studentCourseError}</div>}
                {studentCoursesLoading && !studentCourses.length ? <p className="muted small-copy">Loading available courses…</p> : studentCourses.length ? (
                  <div className="student-course-grid">
                    {studentCourses.map((course) => {
                      const enrolled = enrolledCourseIds.has(course.id)
                      return (
                        <article className="student-course-card" key={course.id}>
                          <div className="student-course-top"><span className="course-status status-published">Published</span><span className="student-course-symbol">▤</span></div>
                          <h3>{course.title}</h3>
                          <p>{course.description || 'No course description has been added yet.'}</p>
                          <small>{course.subject || 'General'} · {course.level || 'All levels'}</small>
                          <button className={enrolled ? 'button button-quiet enrolled-button' : 'button button-primary'} onClick={() => enrollInCourse(course.id)} disabled={enrolled || enrollingCourseId === course.id}>
                            {enrollingCourseId === course.id ? 'Joining…' : enrolled ? '✓ Enrolled' : 'Enrol in course'}
                          </button>
                        </article>
                      )
                    })}
                  </div>
                ) : <p className="muted admin-empty">There are no published courses yet. Check back soon.</p>}
              </section>
            ) : null}
            <section className="materials-panel">
              <div className="courses-heading">
                <div>
                  <p className="eyebrow">LEARNING LIBRARY</p>
                  <h2>Learning materials & lessons</h2>
                  <p className="muted">{role === 'student' ? 'Your private resources and materials shared with your enrolled courses.' : 'Upload resources or create text lessons for your courses.'}</p>
                </div>
                <div className="courses-heading-actions">
                  <button className="button button-quiet" onClick={loadMaterials} disabled={materialsLoading}>↻ Refresh</button>
                  <button className="button button-primary" onClick={() => { setMaterialError(''); setMaterialNotice(''); setMaterialFormOpen((open) => !open) }}>+ Add material</button>
                </div>
              </div>
              {materialNotice && <div className="notice notice-success" role="status">{materialNotice}</div>}
              {materialError && <div className="notice notice-error" role="alert">{materialError}</div>}
              {materialFormOpen && (
                <form className="course-form" onSubmit={saveMaterial}>
                  <div className="course-form-title">
                    <div><h3>Add a learning resource</h3><p className="muted">Create a text lesson or attach a PDF, TXT or Markdown file (max 8 MB).</p></div>
                    <button type="button" className="text-button" onClick={resetMaterialForm}>Close</button>
                  </div>
                  <label>Resource title<input value={materialTitle} onChange={(event) => setMaterialTitle(event.target.value)} placeholder="e.g. Cell Structure — Lesson 1" required maxLength={160}/></label>
                  <label>Lesson content or description<textarea value={materialDescription} onChange={(event) => setMaterialDescription(event.target.value)} placeholder="Write lesson notes, learning objectives or a short description…" rows={5}/></label>
                  <label>Attach a file (optional)
                    <input type="file" accept=".pdf,.txt,.md,application/pdf,text/plain,text/markdown" onChange={(event) => setMaterialFile(event.target.files?.[0] || null)}/>
                  </label>
                  {materialFile && <p className="material-file-hint">Selected: {materialFile.name} · {(materialFile.size / 1024 / 1024).toFixed(2)} MB</p>}
                  {role !== 'student' && (
                    <>
                      <label>Where should this resource appear?
                        <select value={materialScope} onChange={(event) => setMaterialScope(event.target.value)}>
                          <option value="private">Private — only me</option>
                          <option value="course">Course — enrolled students and educator</option>
                          <option value="public">Public — all signed-in learners</option>
                        </select>
                      </label>
                      {materialScope === 'course' && (
                        <label>Course
                          <select value={materialCourseId} onChange={(event) => setMaterialCourseId(event.target.value)} required>
                            <option value="">Choose a course</option>
                            {courses.filter((course) => course.status === 'published' || role === 'admin').map((course) => <option key={course.id} value={course.id}>{course.title}</option>)}
                          </select>
                        </label>
                      )}
                      <label>Publication status<select value={materialStatus} onChange={(event) => setMaterialStatus(event.target.value)}><option value="draft">Draft</option><option value="published">Published</option></select></label>
                    </>
                  )}
                  <div className="course-form-actions">
                    <button type="button" className="button button-quiet" onClick={resetMaterialForm}>Cancel</button>
                    <button type="submit" className="button button-primary" disabled={materialBusy}>{materialBusy ? 'Saving…' : 'Save resource'}</button>
                  </div>
                </form>
              )}
              <div className="course-filters">
                <input value={materialSearch} onChange={(event) => setMaterialSearch(event.target.value)} placeholder="Search learning materials…" aria-label="Search learning materials"/>
                <select value={materialFilter} onChange={(event) => setMaterialFilter(event.target.value)} aria-label="Filter materials by access"><option value="all">All resources</option><option value="private">Private</option><option value="course">Course materials</option><option value="public">Public</option></select>
              </div>
              {role === 'student' && Object.keys(courseProgress).length > 0 && (
                <div className="course-progress-grid">
                  {Object.entries(courseProgress).map(([courseId, progress]) => {
                    const percent = progress.total ? Math.round((progress.completed / progress.total) * 100) : 0
                    return (
                      <article className="course-progress-card" key={courseId}>
                        <div className="course-progress-heading"><strong>{progress.title}</strong><span>{percent}%</span></div>
                        <div className="course-progress-track"><span style={{ width: `${percent}%` }} /></div>
                        <small>{progress.completed} of {progress.total} learning resources completed</small>
                      </article>
                    )
                  })}
                </div>
              )}
              {readingMaterial && (
                <article className="material-reader">
                  <div className="course-form-title">
                    <div><p className="eyebrow">LESSON READER</p><h3>{readingMaterial.title}</h3></div>
                    <button className="text-button" onClick={() => setReadingMaterial(null)}>Close</button>
                  </div>
                  <div className="material-reader-content">{readingMaterial.description || 'No lesson text was added for this resource.'}</div>
                </article>
              )}
              {materialsLoading && !materials.length ? <p className="muted small-copy">Loading learning library…</p> : visibleMaterials.length ? (
                <div className="material-list">
                  {visibleMaterials.map((item) => (
                    <article className="material-row" key={item.id}>
                      <div className="material-icon">{item.file_type === 'application/pdf' ? 'PDF' : item.storage_path ? 'FILE' : 'NOTE'}</div>
                      <div className="material-main">
                        <div className="material-title-line"><h3>{item.title}</h3><span className={`course-status status-${item.status === 'published' ? 'published' : 'draft'}`}>{item.status}</span><span className={`index-status index-${item.index_status || 'not_indexed'}`}>{item.index_status === 'indexed' ? 'Indexed' : item.index_status === 'processing' ? 'Indexing' : item.index_status === 'failed' ? 'Index failed' : 'Not indexed'}</span></div>
                        <p>{item.description || item.file_name || 'Learning resource'}</p>
                        <small>{item.access_scope === 'course' ? 'Course resource' : item.access_scope === 'public' ? 'Shared with learners' : 'Private'} · {item.file_name || 'Text lesson'} · {chunkCountByMaterial[item.id] || 0} passages · {new Date(item.created_at).toLocaleDateString()}</small>
                      </div>
                      <div className="material-actions">
                        {item.storage_path ? (
                          <button className="text-button" onClick={() => openMaterial(item)} disabled={materialActionId === item.id}>{materialActionId === item.id ? 'Opening…' : 'Open file'}</button>
                        ) : (
                          <button className="text-button" onClick={() => setReadingMaterial(item)}>Read lesson</button>
                        )}
                        {(item.owner_id === user.id || role === 'admin') && (
                          <button className="text-button" onClick={() => indexMaterial(item)} disabled={indexBusyId === item.id || (!item.storage_path && !item.description)}>{indexBusyId === item.id ? 'Indexing…' : item.index_status === 'indexed' ? 'Re-index' : 'Index for search'}</button>
                        )}
                        {(item.owner_id === user.id || role === 'admin') && role !== 'student' && (
                          <button className="text-button" onClick={() => toggleMaterialPublication(item)} disabled={materialActionId === item.id}>{item.status === 'published' ? 'Unpublish' : 'Publish'}</button>
                        )}
                        {role === 'student' && item.status === 'published' && (
                          <button
                            className={progressByMaterial.get(item.id)?.completed ? 'text-button progress-complete' : 'text-button'}
                            onClick={() => toggleMaterialProgress(item)}
                            disabled={progressBusyId === item.id}
                          >
                            {progressBusyId === item.id ? 'Saving…' : progressByMaterial.get(item.id)?.completed ? '✓ Completed' : 'Mark complete'}
                          </button>
                        )}
                        {(item.owner_id === user.id || role === 'admin') && <button className="text-button danger-text" onClick={() => removeMaterial(item)} disabled={materialActionId === item.id}>Remove</button>}
                      </div>
                    </article>
                  ))}
                </div>
              ) : <p className="muted admin-empty">{materials.length ? 'No resources match this filter.' : 'Your learning library is empty. Add a lesson or upload your first study document.'}</p>}
              <p className="admin-footnote">Document text is extracted in this browser and split into searchable passages. Scanned PDFs need OCR, which is not enabled yet. No external AI API is used.</p>
            </section>
            {role === 'teacher' || role === 'admin' ? (
              <section className="courses-panel">
                <div className="courses-heading">
                  <div>
                    <p className="eyebrow">ACADEMIC MANAGEMENT</p>
                    <h2>Course management</h2>
                    <p className="muted">{role === 'admin' ? 'Create courses and assign them to educators.' : 'Create and manage your own courses.'}</p>
                  </div>
                  <div className="courses-heading-actions">
                    <button className="button button-quiet" onClick={loadCourses} disabled={coursesLoading}>↻ Refresh</button>
                    <button className="button button-primary" onClick={() => openCourseForm()}>+ Create course</button>
                  </div>
                </div>
                {courseNotice && <div className="notice notice-success" role="status">{courseNotice}</div>}
                {courseError && <div className="notice notice-error" role="alert">{courseError}</div>}
                {courseFormOpen && (
                  <form className="course-form" onSubmit={saveCourse}>
                    <div className="course-form-title">
                      <div><h3>{editingCourseId ? 'Edit course' : 'Create a course'}</h3><p className="muted">Save as a draft first, then publish when ready.</p></div>
                      <button type="button" className="text-button" onClick={resetCourseForm}>Close</button>
                    </div>
                    <label>Course title<input value={courseTitle} onChange={(event) => setCourseTitle(event.target.value)} placeholder="e.g. Introduction to Biology" required maxLength={140}/></label>
                    <label>Description<textarea value={courseDescription} onChange={(event) => setCourseDescription(event.target.value)} placeholder="What will students learn?" rows={3}/></label>
                    <div className="course-form-grid">
                      <label>Subject<input value={courseSubject} onChange={(event) => setCourseSubject(event.target.value)} placeholder="e.g. Biology"/></label>
                      <label>Level<input value={courseLevel} onChange={(event) => setCourseLevel(event.target.value)} placeholder="e.g. Beginner, JSS 2"/></label>
                    </div>
                    {role === 'admin' && (
                      <label>Assign educator
                        <select value={courseTeacherId} onChange={(event) => setCourseTeacherId(event.target.value)}>
                          <option value="">Unassigned</option>
                          {adminProfiles.filter((item) => item.role === 'teacher').map((item) => <option key={item.id} value={item.id}>{item.full_name || 'Unnamed educator'}</option>)}
                        </select>
                      </label>
                    )}
                    <label>Publication status<select value={courseStatus} onChange={(event) => setCourseStatus(event.target.value)}><option value="draft">Draft</option><option value="published">Published</option></select></label>
                    <div className="course-form-actions">
                      <button type="button" className="button button-quiet" onClick={resetCourseForm}>Cancel</button>
                      <button type="submit" className="button button-primary" disabled={courseBusy}>{courseBusy ? 'Saving…' : editingCourseId ? 'Save changes' : 'Create course'}</button>
                    </div>
                  </form>
                )}
                <div className="course-filters">
                  <input value={courseSearch} onChange={(event) => setCourseSearch(event.target.value)} placeholder="Search courses…" aria-label="Search courses"/>
                  <select value={courseStatusFilter} onChange={(event) => setCourseStatusFilter(event.target.value)} aria-label="Filter courses by status"><option value="all">All statuses</option><option value="draft">Drafts</option><option value="published">Published</option><option value="archived">Archived</option></select>
                </div>
                {coursesLoading && !courses.length ? <p className="muted small-copy">Loading courses…</p> : visibleCourses.length ? (
                  <div className="course-list">
                    {visibleCourses.map((course) => (
                      <article className="course-row" key={course.id}>
                        <div className="course-status-mark">{course.status === 'published' ? '✓' : '◷'}</div>
                        <div className="course-row-main">
                          <div className="course-row-title"><h3>{course.title}</h3><span className={`course-status status-${course.status}`}>{course.status}</span></div>
                          <p>{course.description || 'No course description yet.'}</p>
                          <small>{course.subject || 'General'} · {course.level || 'Level not set'} · {courseEnrollments[course.id] || 0} enrolled</small>
                        </div>
                        <div className="course-row-actions">
                          <button className="text-button" onClick={() => openCourseForm(course)}>Edit</button>
                          {course.status === 'published' ? (
                            <button className="text-button" onClick={() => setCoursePublication(course, 'draft')} disabled={courseBusy}>Unpublish</button>
                          ) : course.status === 'archived' ? (
                            <button className="text-button" onClick={() => setCoursePublication(course, 'draft')} disabled={courseBusy}>Restore</button>
                          ) : (
                            <button className="text-button" onClick={() => setCoursePublication(course, 'published')} disabled={courseBusy}>Publish</button>
                          )}
                          {role === 'admin' && course.status !== 'archived' && <button className="text-button danger-text" onClick={() => setCoursePublication(course, 'archived')} disabled={courseBusy}>Archive</button>}
                        </div>
                      </article>
                    ))}
                  </div>
                ) : <p className="muted admin-empty">{courses.length ? 'No courses match these filters.' : 'No courses yet. Create your first course to get started.'}</p>}
              </section>
            ) : null}

          </section>
        )}

          <section className="workspace-panel">
            <div className="workspace-heading">
              <div>
                <p className="eyebrow">STUDY WORKSPACE</p>
                <h2>Your study sessions</h2>
                <p className="muted">Start a topic, save your questions and return to them whenever you need.</p>
              </div>
              <button className="button button-primary new-session-button" onClick={createStudySession} disabled={sessionLoading}>
                + New session
              </button>
            </div>

            {workspaceNotice && <div className="notice notice-error" role="alert">{workspaceNotice}</div>}

            <div className="workspace-grid">
              <aside className="session-sidebar">
                <div className="sidebar-label">RECENT SESSIONS</div>
                {sessionLoading && !sessions.length ? (
                  <p className="muted small-copy">Loading sessions…</p>
                ) : sessions.length ? (
                  sessions.map((session) => (
                    <button
                      key={session.id}
                      className={selectedSession?.id === session.id ? 'session-item selected' : 'session-item'}
                      onClick={() => setSelectedSession(session)}
                    >
                      <span className="session-item-icon">◷</span>
                      <span><b>{session.title || 'Untitled session'}</b><small>{new Date(session.started_at).toLocaleDateString()}</small></span>
                    </button>
                  ))
                ) : (
                  <p className="muted small-copy">No sessions yet. Create one to begin.</p>
                )}
              </aside>

              <section className="chat-panel">
                {selectedSession ? (
                  <>
                    <div className="chat-header">
                      <div><span className="status-dot" /> <b>{selectedSession.title || 'Study session'}</b></div>
                      <span className={modelStatus === 'ready' ? 'engine-status model-ready' : 'engine-status'}>{modelStatus === 'ready' ? 'Self-hosted AI · Qwen 0.5B' : modelStatus === 'loading' || modelStatus === 'generating' ? 'AI preparing…' : 'Hosted AI unavailable'}</span>
                    </div>
                    <div className="chat-history">
                      {chatLoading && !chatMessages.length && <p className="muted small-copy">Loading conversation…</p>}
                      {!chatMessages.length && !chatLoading && (
                        <div className="chat-empty">
                          <span className="chat-empty-icon">✦</span>
                          <h3>What are you studying today?</h3>
                          <p>Ask a question and the workspace will look for relevant passages in your indexed learning materials.</p>
                        </div>
                      )}
                      {chatMessages.map((message) => (
                        <article className={message.role === 'assistant' ? 'chat-message assistant-message' : 'chat-message user-message'} key={message.id}>
                          <span className="message-avatar">{message.role === 'assistant' ? 'AI' : 'You'}</span>
                          <div><small>{message.role === 'assistant' ? 'Study Assistant AI' : 'You'} · {new Date(message.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}{message.localOnly ? ' · local reply' : ''}</small><p>{message.content}</p></div>
                        </article>
                      ))}
                    </div>
                    {retrievalQuery && (
                      <section className="retrieval-results" aria-live="polite">
                        <div className="retrieval-heading"><strong>Document passages for your latest question</strong><span>{retrievedSources.length} found</span></div>
                        {retrievedSources.length ? retrievedSources.map((source) => (
                          <article className="retrieval-source" key={source.id}>
                            <div><b>{source.title}</b><small>Passage {source.chunk_index + 1}</small></div>
                            <p>{source.content}</p>
                          </article>
                        )) : <p className="muted small-copy">No matching indexed passages found. Add and index relevant course materials to improve document search.</p>}
                        <p className="composer-note">These passages are supplied to the self-hosted model as study context. Check the source references in its answer.</p>
                      </section>
                    )}
                    <section className="model-setup">
                      <button type="button" className="model-setup-toggle" onClick={() => setModelSettingsOpen((open) => !open)}>
                        <span><b>Self-hosted AI model</b><small>Hugging Face Space · llama.cpp CPU · free-first hosting</small></span>
                        <span>{modelSettingsOpen ? 'Hide details −' : 'Model details +'}</span>
                      </button>
                      {modelSettingsOpen && (
                        <div className="model-setup-body">
                          <div className="model-info-row"><span>Model</span><strong>Qwen2.5 · 0.5B Instruct</strong></div>
                          <div className="model-info-row"><span>Runtime</span><strong>llama.cpp · hosted CPU inference</strong></div>
                          <div className="model-setup-actions">
                            <button type="button" className="button button-quiet" onClick={checkHostedModel} disabled={modelBusy}>{modelBusy ? 'Checking service…' : modelStatus === 'ready' ? 'Check again' : 'Check AI service'}</button>
                            <span className={modelStatus === 'ready' ? 'model-state model-state-ok' : modelStatus === 'error' ? 'model-state model-state-error' : 'model-state'}>{modelStatus === 'ready' ? 'Ready' : modelStatus === 'loading' ? 'Checking' : modelStatus === 'generating' ? 'Generating' : modelStatus === 'error' ? 'Unavailable' : 'Not loaded'}</span>
                          </div>
                          {modelNotice && <p className={modelStatus === 'error' ? 'model-notice model-notice-error' : 'model-notice'} role="status">{modelNotice}</p>}
                          <p className="model-help">The model runs on our hosted CPU service. Free hosting may sleep or restart, so the first request can take longer while it wakes and loads the model. Study passages are sent through an authenticated server proxy; the inference API key stays on the server and is never exposed in the browser.</p>
                        </div>
                      )}
                    </section>
                    <form className="chat-composer" onSubmit={sendStudyMessage}>
                      <textarea
                        value={draftMessage}
                        onChange={(event) => setDraftMessage(event.target.value)}
                        placeholder="Write a question or topic you want to study…"
                        rows={2}
                        maxLength={6000}
                      />
                      <button className="button button-primary" type="submit" disabled={chatLoading || !draftMessage.trim()}>
                        {chatLoading ? (modelBusy ? 'Thinking…' : 'Searching…') : modelStatus === 'ready' ? 'Ask AI' : 'Ask AI & find sources'} <span>↑</span>
                      </button>
                    </form>
                    <p className="composer-note">Your questions and AI replies are saved to your account. AI inference runs on our self-hosted service; no paid AI API is used.</p>
                  </>
                ) : (
                  <div className="chat-empty">
                    <span className="chat-empty-icon">✦</span>
                    <h3>Begin a study session</h3>
                    <p>Create a session to organise your questions and study notes.</p>
                    <button className="button button-primary" onClick={createStudySession}>Create your first session</button>
                  </div>
                )}
              </section>
            </div>
          </section>

        <footer className="page-footer">Study Assistant AI · Built for learners and educators.</footer>
      </main>
    )
  }

  return (
    <main className="page-shell auth-shell">
      <section className="auth-layout">
        <div className="intro-panel">
          <div className="brand-mark">SA</div>
          <p className="eyebrow">YOUR INTELLIGENT LEARNING COMPANION</p>
          <h1>Make learning <span>make sense.</span></h1>
          <p className="intro-copy">A focused space for students and educators to understand more, study smarter and keep growing.</p>
          <div className="intro-points">
            <div><span>01</span><p>Learn at your own pace</p></div>
            <div><span>02</span><p>Keep your study resources together</p></div>
            <div><span>03</span><p>Build knowledge with AI assistance</p></div>
          </div>
        </div>

        <section className="panel auth-panel">
          <div className="form-heading">
            <p className="eyebrow">{recoveryMode ? 'ACCOUNT SECURITY' : mode === 'signup' ? 'GET STARTED' : 'WELCOME BACK'}</p>
            <h2>{recoveryMode ? 'Choose a new password' : mode === 'signup' ? 'Create your account' : 'Sign in to continue'}</h2>
            <p className="muted">{recoveryMode ? 'Use a strong password you have not used here before.' : mode === 'signup' ? 'Join the learning community.' : 'Pick up where your learning left off.'}</p>
          </div>

          {errorMessage && <div className="notice notice-error" role="alert">{errorMessage}</div>}
          {message && <div className="notice notice-success" role="status">{message}</div>}

          <form onSubmit={handleSubmit} className="auth-form">
            {mode === 'signup' && (
              <label>
                Full name
                <input value={fullName} onChange={(event) => setFullName(event.target.value)} autoComplete="name" placeholder="Your full name" required minLength={2} />
              </label>
            )}
            <label>
              Email address
              <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" placeholder="you@example.com" required />
            </label>
            <label>
              Password
              <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} placeholder="At least 8 characters" required minLength={8} />
            </label>
            <button className="button button-primary" type="submit" disabled={busy}>
              {busy ? 'Please wait…' : mode === 'signup' ? 'Create account' : 'Sign in'}
              {!busy && <span aria-hidden="true">→</span>}
            </button>
          </form>

          {!recoveryMode && mode === 'signin' && (
            <button className="text-button reset-button" type="button" onClick={handlePasswordReset} disabled={busy}>
              Forgot your password?
            </button>
          )}

          {!recoveryMode && <div className="auth-switch">
            {mode === 'signup' ? 'Already have an account?' : 'New to Study Assistant AI?'}
            <button
              className="text-button"
              type="button"
              onClick={() => {
                setMode(mode === 'signup' ? 'signin' : 'signup')
                setMessage('')
                setErrorMessage('')
              }}
            >
              {mode === 'signup' ? 'Sign in' : 'Create an account'}
            </button>
          </div>}
          {recoveryMode && <button className="text-button reset-button" type="button" onClick={() => { setRecoveryMode(false); setMessage(''); setErrorMessage('') }}>Back to sign in</button>}
          <p className="secure-note"><span>●</span> Your account and learning data are protected.</p>
        </section>
      </section>
      <footer className="page-footer">Study Assistant AI · Built for learners and educators.</footer>
    </main>
  )
}
