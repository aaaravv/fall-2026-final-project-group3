// < Highlight leaderboard entries by account identity when available
function getRankDisplay(rank) { // medal emojis
  if (rank === 1) return '🥇'
  if (rank === 2) return '🥈'
  if (rank === 3) return '🥉'

  return rank
}

export function Leaderboard({
  title = 'GENERAL',
  leaderboardData = [],
  currentUser = '',
  currentUserId = '',
}) {
  return (
    <div className="leaderboard-container">
      <div className="leaderboard">
        <h1 className="leaderboard-title">{title}</h1>

        <div className="leaderboard-header">
          <span>RANK</span>
          <span>NAME</span>
        </div>

        <div className="leaderboard-list">
          {leaderboardData.map((player, index) => (
            <div
              key={`${player.name}-${index}`}
              className={`leaderboard-row ${player.profilePicture || player.avatarUrl ? 'has-avatar' : ''} ${
                (player.userId === currentUserId ||
                  (!player.userId && player.name === currentUser))
                  ? 'current-user'
                  : ''
              }`}
            >
              <span className="rank">
                {getRankDisplay(player.rank ?? index + 1)}
              </span>
              {(player.profilePicture || player.avatarUrl) && (
                <img
                  className="leaderboard-avatar"
                  src={player.profilePicture || player.avatarUrl}
                  alt=""
                />
              )}

              <span className="player-name">
                {player.name}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
// > Highlight leaderboard entries by account identity when available