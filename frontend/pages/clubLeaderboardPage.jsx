import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { clubs as starterClubs } from '../data/clubsData'
import { apiRequest, isBackendConfigured } from '../data/api'
import {
  getCurrentUserId,
  getUserStreakDays,
  readCurrentUser,
} from '../data/currentUser'
import { getAvatarImageById } from '../data/avatarImages'
import { Leaderboard } from '../Components/Leaderboard'

const CLUBS_STORAGE_KEY = 'stretchmaster.clubs'

// load a club's saved members and their latest profile ranking data
function readClubs() {
  try {
    const saved = window.localStorage.getItem(CLUBS_STORAGE_KEY)
    if (!saved) return starterClubs
    const parsed = JSON.parse(saved)
    return Array.isArray(parsed) ? parsed : starterClubs
  } catch (error) {
    console.error('Unable to load club leaderboard data.', error)
    return starterClubs
  }
}

function ClubLeaderboardPage() {
  const { clubId } = useParams()
  const [metric, setMetric] = useState('streakDays')
  const [remoteClub, setRemoteClub] = useState(null)
  const [loading, setLoading] = useState(() => isBackendConfigured())
  const profile = readCurrentUser() ?? {}
  const profileId = getCurrentUserId(profile)
  const profileName =
    profile.name || profile.firstName || profile.fullName || profile.email || 'Member'

  useEffect(() => {
    if (!isBackendConfigured() || !clubId) return undefined
    let isCancelled = false
    setLoading(true)

    apiRequest(`/api/leaderboard/clubs/${encodeURIComponent(clubId)}`)
      .then((data) => {
        if (isCancelled || !data) return
        setRemoteClub({
          id: data.clubId,
          name: data.clubName,
          members: Array.isArray(data.leaderboard) ? data.leaderboard : [],
        })
      })
      .catch(() => {
        if (!isCancelled) setRemoteClub(null)
      })
      .finally(() => {
        if (!isCancelled) setLoading(false)
      })

    return () => {
      isCancelled = true
    }
  }, [clubId])

  const club = remoteClub ?? (isBackendConfigured() ? null : readClubs().find((item) => item.id === clubId))

  if (loading && !club) {
    return <main className="club-leaderboard-page"><p>Loading leaderboard...</p></main>
  }

  if (!club) {
    return <h1>Club not found</h1>
  }

  const leaderboardData = (club.members ?? []).map((member) => {
    const isCurrentUser =
      (profileId && member.userId === profileId) ||
      (!member.userId && member.name === profileName)
    const totalMinutes = isCurrentUser
      ? Number(profile.totalMinutes ?? member.totalMinutes ?? 0)
      : Number(member.totalMinutes ?? 0)
    const streakDays = isCurrentUser
      ? getUserStreakDays(profile)
      : Number(member.streakDays ?? 0)
    return {
      ...member,
      ...(isCurrentUser ? { userId: profileId, name: profileName } : {}),
      profilePicture:
        (isCurrentUser && profile.profilePicture) ||
        (isCurrentUser && getAvatarImageById(profile.avatarId)) ||
        member.profilePicture ||
        getAvatarImageById(member.avatarId) ||
        '',
      totalMinutes,
      streakDays,
    }
  }).sort((first, second) => second[metric] - first[metric])

  return (
    <main className="club-leaderboard-page">
      <Link to="/clubs" className="back-link">
        ← Back to Clubs
      </Link>

      {/* //rank by either live profile metric */}
      <label>
        Rank by
        <select value={metric} onChange={(event) => setMetric(event.target.value)}>
          <option value="streakDays">Stretch streak</option>
          <option value="totalMinutes">Total minutes</option>
        </select>
      </label>
      {/* // rank by either live profile metric */}

      <Leaderboard
        title={club.name}
        leaderboardData={leaderboardData.map((member, index) => ({
          ...member,
          rank: index + 1,
        }))}
        currentUser={profileName}
        currentUserId={profileId ?? ''}
      />
    </main>
  )
}

export default ClubLeaderboardPage
// load a club's saved members and their latest profile ranking data
