import { useEffect, useState } from 'react'
import { clubs as starterClubs } from '../data/clubsData'
import { Link } from 'react-router-dom'
import { apiRequest, isBackendConfigured } from '../data/api'
import {
  getCurrentUserId,
  getUserStreakDays,
  readCurrentUser,
} from '../data/currentUser'
import { getAvatarImageById } from '../data/avatarImages'

// show capped member counts and keep just the expandable club leaderboard
const CLUBS_PER_PAGE = 15
const CLUB_MEMBER_LIMIT = 15
const STORAGE_KEY = 'stretchmaster.clubs'
const ADMIN_CLUB_ID = 'club-1'

// link club members and owners to signed-in profile
function prepareClubs(clubList, profile = readCurrentUser() ?? {}) {
  const profileId = getCurrentUserId(profile)
  const profileName =
    profile.name || profile.firstName || profile.fullName || profile.email || 'Member'
  const memberClubs = clubList
    .map((club, clubIndex) => ({
    ...club,
    isAdminClub: club.id === ADMIN_CLUB_ID,
    creatorName: club.id === ADMIN_CLUB_ID
      ? 'StretchMaster Admin'
      : club.creatorName ?? '',
    backgroundImage: club.backgroundImage ?? '',
    members: (club.members ?? []).map((member, memberIndex) => {
      const isCurrentUser =
        (profileId && member.userId === profileId) ||
        (!member.userId && member.name === profileName)
      return {
        ...member,
        ...(isCurrentUser ? {
          userId: profileId,
          name: profileName,
          email: profile.email ?? member.email ?? '',
        } : {}),
        profilePicture: isCurrentUser
          ? (
            profile.profilePicture ||
            getAvatarImageById(profile.avatarId) ||
            member.profilePicture ||
            getAvatarImageById(member.avatarId) ||
            ''
          )
          : member.profilePicture || getAvatarImageById(member.avatarId) || '',
        totalMinutes: isCurrentUser
          ? Number(profile.totalMinutes ?? member.totalMinutes ?? 0)
          : Number(member.totalMinutes ?? 0),
        streakDays: isCurrentUser
          ? getUserStreakDays(profile)
          : member.streakDays ?? Math.max(0, 28 - ((memberIndex * 5 + clubIndex * 2) % 25)),
      }
    }),
    }))

  const adminClub = memberClubs.find((club) => club.id === ADMIN_CLUB_ID)
    ?? prepareClubs(starterClubs)[0]
  const clubNames = new Set(
    adminClub ? [adminClub.name.trim().toLocaleLowerCase()] : [],
  )
  const uniqueClubs = memberClubs.filter((club) => {
    if (club.id === ADMIN_CLUB_ID) return true

    const normalizedName = club.name.trim().toLocaleLowerCase()
    if (!normalizedName || clubNames.has(normalizedName)) return false

    clubNames.add(normalizedName)
    return true
  })

  if (!uniqueClubs.some((club) => club.id === ADMIN_CLUB_ID)) {
    uniqueClubs.unshift(adminClub)
  }

  return uniqueClubs
}
// link club members and owners to signed-in profile

// keep every club ID while rejecting duplicate names
function hasDuplicateClubNames(clubList) {
  const eligibleClubs = clubList
  const adminClub = eligibleClubs.find((club) => club.id === ADMIN_CLUB_ID)
    ?? starterClubs[0]
  const seenNames = new Set([adminClub.name.trim().toLocaleLowerCase()])

  return eligibleClubs.some((club) => {
    if (club.id === ADMIN_CLUB_ID) return false

    const name = club.name.trim().toLocaleLowerCase()
    if (!name || seenNames.has(name)) return true

    seenNames.add(name)
    return false
  })
}
// keep every club ID while rejecting duplicate names

function getInitials(name) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
}

function getAvatarImage(member) {
  if (member.profilePicture || member.avatarUrl) {
    return member.profilePicture ?? member.avatarUrl
  }

  const initials = getInitials(member.name)
  const hue = [...member.name].reduce((total, character) => total + character.charCodeAt(0), 0) % 360
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><rect width="96" height="96" rx="48" fill="hsl(${hue} 52% 43%)"/><text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" fill="white" font-family="Arial,sans-serif" font-size="32" font-weight="700">${initials}</text></svg>`
  return `data:image/svg+xml,${encodeURIComponent(svg)}`
}

// refresh active account's club metrics whenever club directory loads
function loadClubState(profile = readCurrentUser() ?? {}) {
  if (isBackendConfigured()) {
    return { clubs: [], storageError: '' }
  }
  try {
    const savedClubs = window.localStorage.getItem(STORAGE_KEY)
    if (!savedClubs) {
      return { clubs: prepareClubs(starterClubs, profile), storageError: '' }
    }

    const parsedClubs = JSON.parse(savedClubs)
    if (!Array.isArray(parsedClubs)) {
      throw new TypeError('Saved clubs must be a list.')
    }

    const clubs = prepareClubs(parsedClubs, profile)
    const removedDuplicateNames = hasDuplicateClubNames(parsedClubs)
    return {
      clubs,
      storageError: removedDuplicateNames
        ? 'Duplicate saved club names were removed. New club names must be unique.'
        : '',
    }
  } catch (error) {
    console.error('Unable to load saved clubs.', error)
    return {
      clubs: prepareClubs(starterClubs, profile),
      storageError: 'Saved clubs could not be loaded. Showing the starter clubs instead.',
    }
  }
}
// refresh active account's club metrics whenever club directory loads

function sortMembers(members, metric) {
  return [...members].sort((first, second) => second[metric] - first[metric])
}

function normalizeBackendClub(club) {
  return {
    id: String(club.id),
    name: club.name,
    isAdminClub: Boolean(club.isAdminClub),
    creatorId: club.creatorUserId != null ? String(club.creatorUserId) : '',
    creatorName: club.creatorName || 'Member',
    hasPassword: Boolean(club.hasPassword),
    backgroundImage: club.backgroundImage || '',
    members: (club.members ?? []).map((member) => ({
      userId: member.userId != null ? String(member.userId) : '',
      name: member.name || 'Member',
      avatarId: member.avatarId || '',
      profilePicture: getAvatarImageById(member.avatarId),
      totalMinutes: Number(member.totalMinutes ?? 0),
      streakDays: Number(member.streakDays ?? 0),
    })),
  }
}

function ClubsPage() {
  // resolve account identity used by all membership and ownership actions
  const profile = readCurrentUser() ?? {}
  const currentUserId = getCurrentUserId(profile) ?? 'anonymous'
  const currentUserName =
    profile.name || profile.firstName || profile.fullName || profile.email || 'Member'
  const [clubState, setClubState] = useState(() => loadClubState(profile))
  // resolve account identity used by all membership and ownership actions
  const [currentPage, setCurrentPage] = useState(1)
  const [expandedClubs, setExpandedClubs] = useState({})
  const [clubMetrics, setClubMetrics] = useState({})
  const [showCreateForm, setShowCreateForm] = useState(false)
  const [newClubName, setNewClubName] = useState('')
  const [editingClubId, setEditingClubId] = useState(null)
  const [editedClubName, setEditedClubName] = useState('')
  const [nameError, setNameError] = useState('')
  const [notice, setNotice] = useState(null)

  async function refreshClubsFromBackend() {
    if (!isBackendConfigured()) return
    const data = await apiRequest('/api/clubs')
    if (Array.isArray(data?.clubs)) {
      setClubState({
        clubs: data.clubs.map(normalizeBackendClub),
        storageError: '',
      })
    }
  }

  useEffect(() => {
    if (!isBackendConfigured()) return undefined
    let isCancelled = false

    apiRequest('/api/clubs')
      .then((data) => {
        if (isCancelled || !Array.isArray(data?.clubs)) return
        setClubState({
          clubs: data.clubs.map(normalizeBackendClub),
          storageError: '',
        })
      })
      .catch((error) => {
        if (isCancelled) return
        setClubState((previous) => ({
          ...previous,
          storageError: error instanceof Error ? error.message : 'Unable to load clubs from server.',
        }))
      })

    return () => {
      isCancelled = true
    }
  }, [])

  const { clubs, storageError } = clubState
  const pageCount = Math.max(1, Math.ceil(clubs.length / CLUBS_PER_PAGE))
  const visibleClubs = clubs.slice(
    (currentPage - 1) * CLUBS_PER_PAGE,
    currentPage * CLUBS_PER_PAGE,
  )

  function saveClubs(nextClubs) {
    setClubState((previous) => ({ ...previous, clubs: nextClubs }))
    if (isBackendConfigured()) return

    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nextClubs))
      setClubState((previous) => ({ ...previous, storageError: '' }))
    } catch (error) {
      console.error('Unable to save club changes.', error)
      setClubState((previous) => ({
        ...previous,
        storageError: 'Changes are visible now but could not be saved in this browser.',
      }))
    }
  }

  // enforce 15-member club limit while retaining profile-linked membership
  async function joinClub(club) {
    const alreadyJoined = club.members.some((member) =>
      member.userId === currentUserId ||
      (!member.userId && member.name === currentUserName))

    if (isBackendConfigured()) {
      try {
        if (alreadyJoined) {
          await apiRequest(`/api/clubs/${encodeURIComponent(club.id)}/leave`, { method: 'POST' })
          await refreshClubsFromBackend()
          setNotice({ clubId: club.id, text: 'You left this club.' })
        } else {
          let password = ''
          if (club.hasPassword) {
            password = window.prompt(`Enter password for "${club.name}":`) ?? ''
          }
          await apiRequest(`/api/clubs/${encodeURIComponent(club.id)}/join`, {
            method: 'POST',
            body: password ? { password } : {},
          })
          await refreshClubsFromBackend()
          setNotice({ clubId: club.id, text: 'You joined this club!' })
        }
      } catch (error) {
        setNotice({
          clubId: club.id,
          text: error instanceof Error ? error.message : 'Unable to update club membership.',
        })
      }
      return
    }

    if (alreadyJoined) {
      saveClubs(clubs.map((item) => item.id === club.id
        ? {
          ...item,
          members: item.members.filter((member) =>
            member.userId !== currentUserId &&
            (member.userId || member.name !== currentUserName)),
        }
        : item))
      setNotice({ clubId: club.id, text: 'You left this club.' })
      return
    }

    if (club.members.length >= CLUB_MEMBER_LIMIT) {
      setNotice({ clubId: club.id, text: 'This club has reached its 15-member limit.' })
      return
    }

    const joinedMember = {
      userId: currentUserId,
      name: currentUserName,
      email: profile.email ?? '',
      profilePicture: profile.profilePicture ?? '',
      totalMinutes: Number(profile.totalMinutes ?? 0),
      streakDays: getUserStreakDays(profile),
    }
    saveClubs(clubs.map((item) => item.id === club.id
      ? { ...item, members: [...item.members, joinedMember] }
      : item))
    setNotice({ clubId: club.id, text: 'You joined this club!' })
  }

  async function createClub(event) {
    event.preventDefault()
    const name = newClubName.trim()
    if (!name) return
    if (clubs.some((club) => club.name.trim().toLocaleLowerCase() === name.toLocaleLowerCase())) {
      setNameError('A club with this name already exists.')
      return
    }

    if (isBackendConfigured()) {
      try {
        const result = await apiRequest('/api/clubs', {
          method: 'POST',
          body: { name },
        })
        await refreshClubsFromBackend()
        const createdId = result?.club?.id != null ? String(result.club.id) : null
        setCurrentPage(1)
        if (createdId) {
          setExpandedClubs((previous) => ({ ...previous, [createdId]: true }))
          setNotice({ clubId: createdId, text: 'Club created. You are its creator.' })
        }
        setNewClubName('')
        setNameError('')
        setShowCreateForm(false)
      } catch (error) {
        setNameError(error instanceof Error ? error.message : 'Unable to create club.')
      }
      return
    }

    const newClub = {
      id: `club-${Date.now()}`,
      name,
      isAdminClub: false,
      creatorId: currentUserId,
      creatorName: currentUserName,
      backgroundImage: '',
      members: [{
        userId: currentUserId,
        name: currentUserName,
        email: profile.email ?? '',
        profilePicture: profile.profilePicture ?? '',
        totalMinutes: Number(profile.totalMinutes ?? 0),
        streakDays: getUserStreakDays(profile),
      }],
    }
    saveClubs([newClub, ...clubs])
    setCurrentPage(1)
    setExpandedClubs((previous) => ({ ...previous, [newClub.id]: true }))
    setNewClubName('')
    setNameError('')
    setShowCreateForm(false)
    setNotice({ clubId: newClub.id, text: 'Club created. You are its creator.' })
  }

  function startEditingClub(club) {
    setEditingClubId(club.id)
    setEditedClubName(club.name)
  }

  async function saveClubName(event, clubId) {
    event.preventDefault()
    const name = editedClubName.trim()
    if (!name) return
    if (clubs.some((club) => club.id !== clubId
      && club.name.trim().toLocaleLowerCase() === name.toLocaleLowerCase())) {
      setNameError('A club with this name already exists.')
      return
    }

    if (isBackendConfigured()) {
      try {
        await apiRequest(`/api/clubs/${encodeURIComponent(clubId)}`, {
          method: 'PATCH',
          body: { name },
        })
        await refreshClubsFromBackend()
        setEditingClubId(null)
        setEditedClubName('')
        setNameError('')
        setNotice({ clubId, text: 'Club name updated.' })
      } catch (error) {
        setNameError(error instanceof Error ? error.message : 'Unable to rename club.')
      }
      return
    }

    saveClubs(clubs.map((club) => club.id === clubId ? { ...club, name } : club))
    setEditingClubId(null)
    setEditedClubName('')
    setNameError('')
    setNotice({ clubId, text: 'Club name updated.' })
  }

  function updatePodiumLabel(clubId, rank, label) {
    saveClubs(clubs.map((club) => club.id === clubId
      ? {
        ...club,
        podiumLabels: { ...club.podiumLabels, [rank]: label },
      }
      : club))
  }

  async function deleteClub(club) {
    if (
      club.isAdminClub ||
      (club.creatorId !== currentUserId && club.creatorName !== currentUserName)
    ) return
    if (!window.confirm(`Delete "${club.name}"? This cannot be undone.`)) return

    if (isBackendConfigured()) {
      try {
        await apiRequest(`/api/clubs/${encodeURIComponent(club.id)}`, {
          method: 'DELETE',
        })
        await refreshClubsFromBackend()
      } catch (error) {
        setNotice({
          clubId: club.id,
          text: error instanceof Error ? error.message : 'Unable to delete club.',
        })
      }
      return
    }

    const remainingClubs = clubs.filter((item) => item.id !== club.id)
    saveClubs(remainingClubs)
    setCurrentPage((page) => Math.min(page, Math.max(1, Math.ceil(remainingClubs.length / CLUBS_PER_PAGE))))
  }
  // join clubs without a per-club capacity and persist profile-linked ownership

  function uploadBackground(clubId, file) {
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setNotice({ clubId, text: 'Choose an image file for the club background.' })
      return
    }
    if (file.size > 1_500_000) {
      setNotice({ clubId, text: 'Choose an image smaller than 1.5 MB.' })
      return
    }

    const reader = new FileReader()
    reader.onload = async () => {
      if (typeof reader.result !== 'string') {
        setNotice({ clubId, text: 'The image could not be read. Please try another file.' })
        return
      }

      if (isBackendConfigured()) {
        try {
          await apiRequest(`/api/clubs/${encodeURIComponent(clubId)}`, {
            method: 'PATCH',
            body: { backgroundImage: reader.result },
          })
          await refreshClubsFromBackend()
          setNotice({ clubId, text: 'Club background updated.' })
        } catch (error) {
          setNotice({
            clubId,
            text: error instanceof Error ? error.message : 'Unable to save club background.',
          })
        }
        return
      }

      saveClubs(clubs.map((club) => club.id === clubId
        ? { ...club, backgroundImage: reader.result }
        : club))
      setNotice({ clubId, text: 'Club background updated.' })
    }
    reader.onerror = () => {
      console.error('Unable to read the selected club background.', reader.error)
      setNotice({ clubId, text: 'The image could not be read. Please try another file.' })
    }
    reader.readAsDataURL(file)
  }

  function toggleExpanded(clubId) {
    setExpandedClubs((previous) => ({ ...previous, [clubId]: !previous[clubId] }))
  }

  function setMetric(clubId, metric) {
    setClubMetrics((previous) => ({ ...previous, [clubId]: metric }))
  }

  return (
    <main className="clubs-page">

      {/* Left Arrow to Profile */}
   <Link
     to="/profile"
     className="home-nav-arrow left-arrow"
     aria-label="Go to Profile"
     title="Profile"
   >
     <svg viewBox="0 0 24 24" aria-hidden="true">
       <path d="M15 5l-7 7 7 7" />
     </svg>
   </Link>

   {/* Right Arrow to Home */}
   <Link
     to="/home"
     className="home-nav-arrow right-arrow"
     aria-label="Go to Home"
     title="Home"
   >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M9 5l7 7-7 7" />
      </svg>
    </Link>
   
      <header className="clubs-heading">
        <div>
          <p className="clubs-brand">StretchMaster</p>
          <h1>Clubs</h1>
          <p className="clubs-subtitle">
            Find your people. Climb the leaderboard. Become a stretching master.
          </p>
        </div>
        <button
          type="button"
          className="create-club-button"
          onClick={() => setShowCreateForm(true)}
        >
          + Club
        </button>
      </header>

      {storageError && <p className="clubs-storage-message" role="status">{storageError}</p>}

      {visibleClubs.length === 0 ? (
        <div className="clubs-empty">
          <h2>No clubs yet</h2>
          <p>Create a club to get started.</p>
        </div>
      ) : (
        <div className="clubs-grid">
          {visibleClubs.map((club) => {
            const metric = clubMetrics[club.id] ?? 'totalMinutes'
            const sortedMembers = sortMembers(club.members, metric)
            const leaderboardTop = sortedMembers.slice(0, 3)
            // identify active account's membership and creator permissions
            const isCreator = !club.isAdminClub && (
              club.creatorId === currentUserId || club.creatorName === currentUserName
            )
            const isMember = club.members.some((member) =>
              member.userId === currentUserId ||
              (!member.userId && member.name === currentUserName))
            const podiumMembers = [
              leaderboardTop[1] && { member: leaderboardTop[1], rank: 2 },
              leaderboardTop[0] && { member: leaderboardTop[0], rank: 1 },
              leaderboardTop[2] && { member: leaderboardTop[2], rank: 3 },
            ].filter(Boolean)

            return (
              <article className="club-card" key={club.id}>
                <header className="club-card-header">
                  <div>
                    {editingClubId === club.id ? (
                      <form
                        className="club-name-edit"
                        onSubmit={(event) => saveClubName(event, club.id)}
                      >
                        <input
                          aria-label={`Edit ${club.name} club name`}
                          type="text"
                          maxLength="48"
                          value={editedClubName}
                          onChange={(event) => {
                            setEditedClubName(event.target.value)
                            setNameError('')
                          }}
                          required
                          autoFocus
                        />
                        <button type="submit">Save</button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingClubId(null)
                            setEditedClubName('')
                          }}
                        >
                          Cancel
                        </button>
                        <label className="club-background-upload">
                          Change club picture
                          <input
                            type="file"
                            accept="image/*"
                            aria-label={`Change club picture for ${club.name}`}
                            onChange={(event) => {
                              uploadBackground(club.id, event.target.files?.[0])
                              event.target.value = ''
                            }}
                          />
                        </label>
                      </form>
                    ) : (
                      <h2>{club.name}</h2>
                    )}
                    {editingClubId === club.id && nameError && (
                      <p className="club-name-error" role="alert">{nameError}</p>
                    )}
                    {/* // show current club capacity */}
                    <span className="club-member-count">
                      {club.members.length} / {CLUB_MEMBER_LIMIT} members
                    </span>
                  </div>
                  <div className="club-header-actions">
                    <button
                      type="button"
                      className="club-join-button"
                      onClick={() => joinClub(club)}
                      disabled={!isMember && club.members.length >= CLUB_MEMBER_LIMIT}
                    >
                      {isMember ? 'Leave' : 'Join'}
                    </button>
                    {/* // restrict edit and delete controls to the club owner */}
                    {isCreator && editingClubId !== club.id && (
                      <div className="club-owner-actions">
                        <button type="button" onClick={() => startEditingClub(club)}>
                          Edit
                        </button>
                        <button type="button" onClick={() => deleteClub(club)}>
                          Delete
                        </button>
                      </div>
                    )}
                    {club.isAdminClub && <span className="club-admin-badge">Admin club</span>}
                  </div>
                </header>

                <section
                  className={`club-spotlight ${club.backgroundImage ? 'has-background' : ''}`}
                  style={club.backgroundImage
                    ? { backgroundImage: `linear-gradient(180deg, rgba(14, 17, 26, 0.55), rgba(14, 17, 26, 0.68)), url("${club.backgroundImage}")` }
                    : undefined}
                  aria-label={`${club.name} top members`}
                >
                  <div className="club-spotlight-toolbar">
                    <span className="club-spotlight-label">CLUB PODIUM</span>
                    <button
                      type="button"
                      className={`club-metric-control ${metric === 'streakDays' ? 'is-streak' : ''}`}
                      role="switch"
                      aria-checked={metric === 'streakDays'}
                      aria-label={`Ranking metric for ${club.name}`}
                      onClick={() => setMetric(
                        club.id,
                        metric === 'totalMinutes' ? 'streakDays' : 'totalMinutes',
                      )}
                    >
                      <span className="club-metric-label mobility-label">Minutes</span>
                      <span className="club-metric-label streak-label">Streak</span>
                      <span className="club-metric-thumb" aria-hidden="true" />
                    </button>
                  </div>

                  {podiumMembers.length ? (
                    <div className="club-podium">
                      {podiumMembers.map(({ member, rank }) => (
                        <div className={`club-podium-place place-${rank}`} key={`${member.name}-${rank}`}>
                          <img
                            className="club-podium-avatar"
                            src={getAvatarImage(member)}
                            alt={`${member.name}'s profile picture`}
                          />
                          <span className="club-podium-name">{member.name}</span>
                          <strong className="club-podium-score">
                            {metric === 'totalMinutes'
                              ? `${member.totalMinutes ?? 0} min`
                              : `${member.streakDays} day${member.streakDays === 1 ? '' : 's'}`}
                          </strong>
                          <span className="club-podium-step">
                            <input
                              className="club-podium-medal"
                              type="text"
                              aria-label={`Customize ${rank === 1 ? 'first' : rank === 2 ? 'second' : 'third'} place label for ${club.name}`}
                              value={club.podiumLabels?.[rank] ?? (rank === 1 ? '🥇' : rank === 2 ? '🥈' : '🥉')}
                              onChange={(event) => updatePodiumLabel(club.id, rank, event.target.value)}
                            />
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="club-no-members">Be the first to join this club.</p>
                  )}
                </section>

                {notice?.clubId === club.id && (
                  <p className="club-notice" role="status">{notice.text}</p>
                )}

                {expandedClubs[club.id] && (
                  <section className="club-full-leaderboard" aria-label={`${club.name} full leaderboard`}>
                    <h3>Member leaderboard</h3>
                    {sortedMembers.length ? (
                      <ol>
                        {sortedMembers.map((member, index) => (
                          <li key={`${member.name}-${index}`}>
                            <span className="club-full-rank">{index + 1}</span>
                            <img
                              className="club-full-avatar"
                              src={getAvatarImage(member)}
                              alt=""
                            />
                            <span className="club-full-name">{member.name}</span>
                            <span className="club-full-score">
                              {metric === 'totalMinutes'
                                ? `${member.totalMinutes ?? 0} min`
                                : `${member.streakDays} day${member.streakDays === 1 ? '' : 's'}`}
                            </span>
                          </li>
                        ))}
                      </ol>
                    ) : (
                      <p>No members yet.</p>
                    )}
                  </section>
                )}

                <button
                  type="button"
                  className="club-expand-button"
                  aria-expanded={Boolean(expandedClubs[club.id])}
                  onClick={() => toggleExpanded(club.id)}
                >
                  {expandedClubs[club.id] ? 'Hide leaderboard' : 'Expand leaderboard'}
                  <span aria-hidden="true">{expandedClubs[club.id] ? '−' : '+'}</span>
                </button>
              </article>
            )
          })}
        </div>
      )}

      {pageCount > 1 && (
        <nav className="clubs-pagination" aria-label="Club pages">
          <button
            type="button"
            onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
            disabled={currentPage === 1}
          >
            Previous
          </button>
          <span>Page {currentPage} of {pageCount}</span>
          <button
            type="button"
            onClick={() => setCurrentPage((page) => Math.min(pageCount, page + 1))}
            disabled={currentPage === pageCount}
          >
            Next
          </button>
        </nav>
      )}

      {showCreateForm && (
        <div className="modal-overlay" onClick={() => setShowCreateForm(false)}>
          <form
            className="create-club-modal"
            onSubmit={createClub}
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              className="modal-close"
              aria-label="Close create club form"
              onClick={() => setShowCreateForm(false)}
            >
              ×
            </button>
            <p className="clubs-eyebrow">Start a community</p>
            <h2>Create a club</h2>
            <label htmlFor="new-club-name">Club name</label>
            <input
              id="new-club-name"
              type="text"
              maxLength="48"
              value={newClubName}
              onChange={(event) => {
                setNewClubName(event.target.value)
                setNameError('')
              }}
              placeholder="e.g. Morning Mobility"
              required
              autoFocus
            />
            {nameError && <p className="club-name-error" role="alert">{nameError}</p>}
            <p className="create-club-note">
              You’ll be the creator and can add a background image to your club card.
            </p>
            <button type="submit" className="create-club-submit">Create club</button>
          </form>
        </div>
      )}
    </main>
  )
}

export default ClubsPage
