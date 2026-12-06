// < Load a club's saved members and their latest profile ranking data
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { clubs as starterClubs } from '../data/clubsData'
import {
  getCurrentUserId,
  getUserMobilityLevel,
  getUserStreakDays,
  readCurrentUser,
} from '../data/currentUser'
import { Leaderboard } from '../Components/Leaderboard'

const CLUBS_STORAGE_KEY = 'stretchmaster.clubs'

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
  const [metric, setMetric] = useState('mobilityLevel')
  const profile = readCurrentUser() ?? {}
  const profileId = getCurrentUserId(profile)
  const profileName =
    profile.name || profile.firstName || profile.fullName || profile.email || 'Member'
  const club = readClubs().find((item) => item.id === clubId)

  if (!club) {
    return <h1>Club not found</h1>
  }

  const leaderboardData = (club.members ?? []).map((member) => {
    const isCurrentUser =
      (profileId && member.userId === profileId) ||
      (!member.userId && member.name === profileName)
    const mobilityLevel = isCurrentUser
      ? getUserMobilityLevel(profile)
      : Number(member.mobilityLevel ?? 1)
    const streakDays = isCurrentUser
      ? getUserStreakDays(profile)
      : Number(member.streakDays ?? 0)
    return {
      ...member,
      ...(isCurrentUser ? { userId: profileId, name: profileName } : {}),
      mobilityLevel,
      streakDays,
    }
  }).sort((first, second) => second[metric] - first[metric])

  return (
    <main className="club-leaderboard-page">
      <Link to="/clubs" className="back-link">
        ← Back to Clubs
      </Link>

      {/* // < Rank by either live profile metric */}
      <label>
        Rank by
        <select value={metric} onChange={(event) => setMetric(event.target.value)}>
          <option value="mobilityLevel">Mobility</option>
          <option value="streakDays">Stretch streak</option>
        </select>
      </label>
      {/* // > Rank by either live profile metric */}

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
// > Load a club's saved members and their latest profile ranking data
