import { useEffect, useState } from 'react'
import { Leaderboard } from '../Components/Leaderboard'
import { apiRequest, isBackendConfigured } from '../data/api'
import { getAvatarImageById } from '../data/avatarImages'
import { getCurrentUserId, readCurrentUser } from '../data/currentUser'

function LeaderboardPage() {
  const [sort, setSort] = useState('streakDays')
  const [leaderboardData, setLeaderboardData] = useState([])
  const [error, setError] = useState('')
  const profile = readCurrentUser() ?? {}
  const profileId = getCurrentUserId(profile) ?? ''
  const profileName =
    profile.name || profile.firstName || profile.fullName || profile.email || 'Member'

  useEffect(() => {
    if (!isBackendConfigured()) return undefined
    let isCancelled = false

    apiRequest(`/api/leaderboard?sort=${encodeURIComponent(sort)}`)
      .then((data) => {
        if (isCancelled) return
        setLeaderboardData(Array.isArray(data?.leaderboard) ? data.leaderboard : [])
        setError('')
      })
      .catch((err) => {
        if (isCancelled) return
        setError(err instanceof Error ? err.message : 'Unable to load leaderboard.')
      })

    return () => {
      isCancelled = true
    }
  }, [sort])

  return (
    <main>
      <label>
        Rank by{' '}
        <select value={sort} onChange={(event) => setSort(event.target.value)}>
          <option value="streakDays">Stretch streak</option>
          <option value="totalMinutes">Total minutes</option>
        </select>
      </label>
      {error && <p role="alert">{error}</p>}
      <Leaderboard
        leaderboardData={leaderboardData.map((player) => {
          const isCurrentUser =
            (profileId && player.userId === profileId) ||
            (!player.userId && player.name === profileName)
          return {
            ...player,
            profilePicture:
              (isCurrentUser && profile.profilePicture) ||
              (isCurrentUser && getAvatarImageById(profile.avatarId)) ||
              player.profilePicture ||
              getAvatarImageById(player.avatarId) ||
              '',
          }
        })}
        currentUser={profileName}
        currentUserId={profileId}
      />
    </main>
  )
}

export default LeaderboardPage