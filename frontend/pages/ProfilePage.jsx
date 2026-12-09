import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { STRETCH_LESSONS } from '../data/stretchLessons'
// bind profile fields to account shared with clubs and leaderboards
import {
  getUserMobilityLevel,
  getUserStreakDays,
  readCurrentUser,
  saveCurrentUser,
} from '../data/currentUser'
import './ProfilePage.css'
import StretchMilestones from '../Components/StretchMilestones'
import ProfileLessonProgress from './ProfileLessonProgress'
import ProfilePerformance from '../Components/ProfilePerformance'

const LESSON_STORAGE_KEY = 'stretchmaster_lesson_results_v1'
const USER_STORAGE_KEYS = [
  'stretchmaster_user',
  'stretchmaster_current_user',
  'user',
]

const usernameAdjectives = [
 'Swift', 'Brave', 'Cosmic', 'Lucky', 'Mighty', 'Silent', 'Golden', 'Frosty',
  'Clever', 'Wild', 'Neon', 'Rapid', 'Happy', 'Calm', 'Epic', 'Bold',
  'Jade', 'Amber', 'Silver', 'Azure', 'Gentle', 'Bright', 'Sunny', 'Steady',
  'Nimble', 'Quiet', 'Lunar', 'Solar', 'Vivid', 'Agile', 'Royal', 'Kind',
  'Fierce', 'Electric', 'Velvet', 'Crimson', 'Cobalt', 'Emerald', 'Obsidian', 'Astral',
  'Zesty', 'Turbo', 'Hyper', 'Witty', 'Sly', 'Daring', 'Fearless', 'Jolly',
  'Breezy', 'Crisp', 'Mellow', 'Snappy', 'Plucky', 'Valiant', 'Radiant', 'Mystic',
  'Phantom', 'Shadow', 'Thunder', 'Stormy', 'Misty', 'Coral', 'Violet', 'Indigo',
  'Scarlet', 'Ivory', 'Bronze', 'Platinum', 'Copper', 'Steel', 'Titanium', 'Dapper',
  'Fancy', 'Groovy', 'Funky', 'Chill', 'Cozy', 'Lively', 'Peppy', 'Perky',
  'Chipper', 'Spunky', 'Gutsy', 'Hardy', 'Sturdy', 'Tough', 'Rugged', 'Sleek',
  'Smooth', 'Sharp', 'Keen', 'Slick', 'Flashy', 'Snazzy', 'Classy', 'Noble',
  'Gallant', 'Heroic', 'Loyal', 'True', 'Honest', 'Cheerful', 'Gleeful', 'Upbeat',
  'Bouncy', 'Spry', 'Fleet', 'Brisk', 'Zippy', 'Starlit', 'Moonlit', 'Sunlit',
  'Dewy', 'Frosted', 'Icy', 'Blazing', 'Fiery', 'Smoky', 'Earthy', 'Oceanic',
  'Alpine', 'Desert', 'Tropical', 'Arctic', 'Nordic', 'Celtic', 'Spartan', 'Trojan',
  'Titan', 'Apex', 'Prime', 'Ultra', 'Mega', 'Super', 'Omega', 'Alpha',
  'Zen', 'Serene', 'Tranquil', 'Placid', 'Peaceful', 'Dreamy', 'Airy', 'Cloudy',
  'Windy', 'Gusty', 'Rainy', 'Snowy', 'Sunny', 'Dawn', 'Dusk', 'Twilight',
  'Midnight', 'Nocturnal', 'Celestial', 'Nebular', 'Galactic', 'Stellar', 'Orbital', 'Quantum',
  'Atomic', 'Sonic', 'Kinetic', 'Dynamic', 'Static', 'Magnetic', 'Plasma', 'Laser',
  'Cyber', 'Pixel', 'Retro', 'Vintage', 'Classic', 'Modern', 'Future', 'Timeless',
  'Ancient', 'Mythic', 'Fabled', 'Legendary', 'Grand', 'Majestic', 'Regal', 'Sovereign',
  'Imperial', 'Baron', 'Knightly', 'Valorous', 'Stalwart', 'Dauntless', 'Intrepid', 'Resolute',
  'Tenacious', 'Fierce', 'Savage', 'Untamed', 'Feral', 'Primal', 'Rogue', 'Maverick',
  'Rebel', 'Outlaw', 'Nomad', 'Wandering', 'Roaming', 'Drifting', 'Soaring', 'Gliding',
  'Diving', 'Leaping', 'Bounding', 'Sprinting', 'Dashing', 'Rushing', 'Surging', 'Roaring',
  'Howling', 'Prowling', 'Stalking', 'Lurking', 'Hidden', 'Secret', 'Stealthy', 'Covert',
  'Cryptic', 'Enigmatic', 'Arcane', 'Runic', 'Eldritch', 'Eerie', 'Spooky', 'Spectral',
  'Ghostly', 'Hollow', 'Sunken', 'Deep', 'Abyssal', 'Tidal', 'Coastal', 'Riverine',
].map((s) => s.trim().replace(/^./, (c) => c.toUpperCase()))

const usernameNouns = [
  'Falcon', 'Otter', 'Panda', 'Tiger', 'Wolf', 'Fox', 'Raven', 'Dragon',
  'Penguin', 'Koala', 'Dolphin', 'Badger', 'Eagle', 'Turtle', 'Bear', 'Lynx',
  'Hawk', 'Owl', 'Lion', 'Leopard', 'Cheetah', 'Jaguar', 'Puma', 'Cougar',
  'Rabbit', 'Hare', 'Squirrel', 'Chipmunk', 'Beaver', 'Moose', 'Elk', 'Deer',
  'Bison', 'Buffalo', 'Rhino', 'Hippo', 'Giraffe', 'Zebra', 'Elephant', 'Camel',
  'Llama', 'Alpaca', 'Gecko', 'Iguana', 'Chameleon', 'Frog', 'Toad', 'Newt',
  'Salamander', 'Shark', 'Whale', 'Orca', 'Seal', 'Walrus', 'Narwhal', 'Octopus',
  'Squid', 'Manta', 'Ray', 'Seahorse', 'Starfish', 'Crab', 'Lobster', 'Butterfly',
  'Moth', 'Bee', 'Firefly', 'Beetle', 'Cricket', 'Finch', 'Sparrow', 'Robin',
  'Wren', 'Heron', 'Crane', 'Swan', 'Goose', 'Duck', 'Pelican', 'Puffin',
  'Toucan', 'Parrot', 'Macaw', 'Peacock', 'Phoenix', 'Griffin', 'Pegasus', 'Unicorn',
  'Comet', 'Meteor', 'Nova', 'Star', 'Moon', 'Planet', 'Galaxy', 'Voyager',
  'Ranger', 'Explorer', 'Pilot', 'Captain', 'Summit', 'Canyon', 'River', 'Glacier',
  'Wolverine', 'Weasel', 'Ferret', 'Stoat', 'Mink', 'Marten', 'Raccoon', 'Opossum',
  'Armadillo', 'Porcupine', 'Hedgehog', 'Kangaroo', 'Wallaby', 'Wombat', 'Platypus', 'Sloth',
  'Anteater', 'Pangolin', 'Meerkat', 'Mongoose', 'Jackal', 'Coyote', 'Hyena', 'Bobcat',
  'Ocelot', 'Caracal', 'Serval', 'Panther', 'Mastiff', 'Husky', 'Samoyed', 'Shiba',
  'Corgi', 'Beagle', 'Collie', 'Terrier', 'Whippet', 'Greyhound', 'Crow', 'Magpie',
  'Jay', 'Kingfisher', 'Albatross', 'Condor', 'Vulture', 'Osprey', 'Kestrel', 'Woodpecker',
  'Hummingbird', 'Flamingo', 'Stork', 'Ibis', 'Spoonbill', 'Loon', 'Grebe', 'Tortoise',
  'Terrapin', 'Basilisk', 'Komodo', 'Skink', 'Axolotl', 'Sturgeon', 'Marlin', 'Barracuda',
  'Piranha', 'Swordfish', 'Nebula', 'Orbit', 'Eclipse', 'Solstice', 'Equinox', 'Zenith',
  'Horizon', 'Vortex', 'Cascade', 'Rapids', 'Lagoon', 'Fjord', 'Tundra', 'Meadow',
  'Prairie', 'Savanna', 'Volcano', 'Geyser', 'Avalanche', 'Monsoon', 'Cyclone', 'Tempest',
  'Zephyr', 'Breeze', 'Gale', 'Blizzard', 'Hailstorm', 'Thunderbolt', 'Lightning', 'Aurora',
  'Mirage', 'Oasis', 'Dune', 'Mesa', 'Plateau', 'Ridge', 'Peak', 'Crest',
  'Crag', 'Cliff', 'Cavern', 'Grotto', 'Hollow', 'Grove', 'Thicket', 'Timber',
  'Redwood', 'Sequoia', 'Cedar', 'Cypress', 'Willow', 'Aspen', 'Birch', 'Maple',
  'Oak', 'Pine', 'Spruce', 'Fir', 'Bamboo', 'Lotus', 'Orchid', 'Thistle',
  'Fern', 'Moss', 'Lichen', 'Acorn', 'Pebble', 'Boulder', 'Granite', 'Quartz',
  'Onyx', 'Opal', 'Topaz', 'Sapphire', 'Ruby', 'Garnet', 'Jasper', 'Agate',
  'Flint', 'Obsidian', 'Cobalt', 'Sentinel', 'Guardian', 'Warden', 'Knight', 'Paladin',
  'Archer', 'Hunter', 'Tracker', 'Scout', 'Pathfinder', 'Pioneer', 'Mariner', 'Sailor',
  'Navigator', 'Skipper', 'Admiral', 'Corsair', 'Privateer', 'Buccaneer', 'Viking', 'Spartan',
  'Samurai', 'Ronin', 'Shogun', 'Ninja', 'Monk', 'Sage', 'Oracle', 'Druid',
  'Wizard', 'Sorcerer', 'Alchemist', 'Artisan', 'Smith', 'Forger', 'Tinker', 'Builder',
  'Strider', 'Sprinter', 'Vaulter', 'Climber', 'Diver', 'Swimmer', 'Surfer', 'Skater',
  'Rider', 'Jumper', 'Leaper', 'Glider', 'Runner', 'Hiker', 'Mountaineer', 'Explorer',
].map((s) => s.trim().replace(/^./, (c) => c.toUpperCase()))


// Shuffle all combinations once, then draw without replacement.
function createUsernamePool() {
  const pool = [...new Set(usernameAdjectives.flatMap((adjective) =>
    usernameNouns.flatMap((noun) => [`${adjective}${noun}`, `${noun}${adjective}`]),
  ))]
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[pool[i], pool[j]] = [pool[j], pool[i]]
  }
  return pool
}

function readStoredLessons() {
  try {
    const raw = window.localStorage.getItem(LESSON_STORAGE_KEY)
    return raw ? JSON.parse(raw) : {}
  } catch {
    return {}
  }
}

function readSignedInUser() {
  const currentUser = readCurrentUser()
  if (currentUser) {
    return {
      ...currentUser,
      name:
        currentUser.name ||
        currentUser.fullName ||
        currentUser.displayName ||
        currentUser.firstName ||
        currentUser.email ||
        'Member',
    }
  }

  for (const key of USER_STORAGE_KEYS) {
    try {
      const raw = window.localStorage.getItem(key)
      if (!raw) continue
      const parsed = JSON.parse(raw)
      if (parsed && typeof parsed === 'object') {
        const name =
          parsed.name ||
          parsed.fullName ||
          parsed.displayName ||
          parsed.firstName ||
          parsed.email ||
          'Member'
        return {
          name,
          email: parsed.email || '',
        }
      }
      if (typeof parsed === 'string' && parsed.trim()) {
        return { name: parsed.trim(), email: '' }
      }
    } catch {
      const raw = window.localStorage.getItem(key)
      if (raw && raw.trim()) {
        return { name: raw.trim(), email: '' }
      }
    }
  }
  return { name: 'Member', email: '' }
}

function getInitials(name = '') {
  const parts = name
    .replace(/@.*/, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  if (parts.length === 0) return 'SM'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

// Keep avatar IDs stable so existing saved selections continue to work.
const avatarOptions = [
  // Dylan's collection
  { id: 'fox', label: 'Car', image: '/avatars/dylan/car.jpg' },
  { id: 'panda', label: 'Mountains', image: '/avatars/dylan/mountains.jpg' },
  { id: 'tiger', label: 'Stocks', image: '/avatars/dylan/stocks.jpg' },
  { id: 'bear', label: 'Wolf', image: '/avatars/dylan/wolf.jpg' },

  // Raina's collection
  { id: 'koala', label: 'Grass', image: '/avatars/raina/grass.png' },
  { id: 'frog', label: 'Wildflowers', image: '/avatars/raina/wildflowers.png' },
  { id: 'rabbit', label: 'Hay', image: '/avatars/raina/hay.png' },
  { id: 'penguin', label: 'Horse', image: '/avatars/raina/horse.png' },

  // Aarav's collection
  { id: 'owl', label: 'Owl', emoji: '🦉' },
  { id: 'lion', label: 'Lion', emoji: '🦁' },
  { id: 'dog', label: 'Dog', emoji: '🐶' },
  { id: 'cat', label: 'Cat', emoji: '🐱' },

  // Hunter's collection
  { id: 'monkey', label: 'Monkey', emoji: '🐵' },
  { id: 'unicorn', label: 'Unicorn', emoji: '🦄' },
  { id: 'dragon', label: 'Dragon', emoji: '🐲' },
  { id: 'whale', label: 'Whale', emoji: '🐳' },
]

const developerCollections = [
  { name: 'Dylan', avatars: avatarOptions.slice(0, 4) },
  { name: 'Raina', avatars: avatarOptions.slice(4, 8) },
  { name: 'Aarav', avatars: avatarOptions.slice(8, 12) },
  { name: 'Hunter', avatars: avatarOptions.slice(12, 16) },
]

const demoPrograms = [
  {
    id: 'upper-body',
    name: 'Upper body mobility',
    focus: 'Shoulders and upper body',
    sessionsThisWeek: 2,
    weeklyTarget: 3,
    totalSessions: 6,
    exercises: ['Shoulder stretch', 'Cross-body stretch'],
  },
  {
    id: 'lower-body',
    name: 'Lower body flexibility',
    focus: 'Legs and lower body',
    sessionsThisWeek: 1,
    weeklyTarget: 1,
    totalSessions: 2,
    exercises: ['Hamstring stretch', 'Calf stretch'],
  },
]

function ProfileDialog({ children, titleId, onClose }) {
  const dialogRef = useRef(null)

  useEffect(() => {
    const dialog = dialogRef.current
    dialog.showModal()
    return () => dialog.close()
  }, [])

  return (
    <dialog
      ref={dialogRef}
      className="profile-card profile-modal"
      aria-labelledby={titleId}
      onCancel={(event) => { event.preventDefault(); onClose() }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose() }}
    >
      <div className="profile-modal-content">{children}</div>
    </dialog>
  )
}

// > Profile page component
function ProfilePage() {
  const [filter, setFilter] = useState('all')
  const [weeklyTargets, setWeeklyTargets] = useState({})
  const [storedLessons] = useState(readStoredLessons)
  // use signed-up profile's name and live leaderboard metrics
  const [user, setUser] = useState(readSignedInUser)
  // Navigation hook for programmatic routing
  const navigate = useNavigate()

    async function handleLogout() {
      try {
        const apiBaseUrl = import.meta.env.VITE_API_BASE_URL?.replace(/\/+$/, '')
        if (apiBaseUrl) {
          await fetch(`${apiBaseUrl}/api/auth/logout`, {
            method: 'POST',
            credentials: 'include',
          })
        }
      } catch {
        // Clear local session state even if the network call fails
      } finally {
        for (const key of USER_STORAGE_KEYS) {
          window.localStorage.removeItem(key)
        }
        window.localStorage.removeItem('stretchmaster-username')
        window.localStorage.removeItem('stretchmaster-avatar')
        setUser({ name: 'Member', email: '' })
        setUsername('')
        setAvatarId('')
        navigate('/')
      }
    }

  const [mobilityLevel, setMobilityLevel] = useState(() =>
    String(getUserMobilityLevel(readCurrentUser())),
  )
  const [streakDays, setStreakDays] = useState(() =>
    String(getUserStreakDays(readCurrentUser())),
  )
  const [profileNotice, setProfileNotice] = useState('')
  // use signed-up profile's name and live leaderboard metrics

  // Temporary browser-only storage until Google OAuth and the database are connected.
  const [username, setUsername] = useState(
    () => window.localStorage.getItem('stretchmaster-username') || '',
  )
  const [usernamePool, setUsernamePool] = useState(createUsernamePool)
  const [usernameIndex, setUsernameIndex] = useState(0)
  const suggestedUsername = usernamePool[usernameIndex]
  const [draftAvatarId, setDraftAvatarId] = useState('')
  const [avatarId, setAvatarId] = useState(
    () => window.localStorage.getItem('stretchmaster-avatar') || '',
  )
  const [avatarPickerOpen, setAvatarPickerOpen] = useState(false)
  const [usernameConfirmOpen, setUsernameConfirmOpen] = useState(false)

  const [usernameEditing, setUsernameEditing] = useState(false)

  function regenerateUsername() {
    if (usernameIndex + 1 < usernamePool.length) {
      setUsernameIndex(usernameIndex + 1)
    } else {
      const nextPool = createUsernamePool()
      if (nextPool[0] === suggestedUsername) {
        ;[nextPool[0], nextPool[1]] = [nextPool[1], nextPool[0]]
      }
      setUsernamePool(nextPool)
      setUsernameIndex(0)
    }
  }

  function confirmUsername() {
    if (username) return
    setUsernameConfirmOpen(false)
    setUsernameEditing(false)
    window.localStorage.setItem('stretchmaster-username', suggestedUsername)
    setUsername(suggestedUsername)
    const updatedUser = saveCurrentUser({
      name: suggestedUsername,
      displayName: suggestedUsername,
    })
    if (updatedUser) setUser(updatedUser)
    openAvatarPicker()
  }

  function openAvatarPicker() {
    setDraftAvatarId(avatarId)
    setAvatarPickerOpen(true)
  }

  function chooseAvatar(id) {
    const avatar = avatarOptions.find((option) => option.id === id)
    if (!avatar) return
    window.localStorage.setItem('stretchmaster-avatar', id)
    setAvatarId(id)
    // share selected profile image with club leaderboard entries
    const updatedUser = saveCurrentUser({ profilePicture: avatar.image ?? '' })
    if (updatedUser) setUser(updatedUser)
    // share selected profile image with club leaderboard entries
    setAvatarPickerOpen(false)
  }

  // save mobility and streak values consumed by each club leaderboard
  function saveLeaderboardMetrics(event) {
    event.preventDefault()
    const updatedUser = saveCurrentUser({
      mobilityLevel: Number(mobilityLevel),
      stretchability: Number(mobilityLevel),
      streakDays: Number(streakDays),
    })
    if (!updatedUser) {
      setProfileNotice('Your profile could not be saved in this browser.')
      return
    }

    setUser(updatedUser)
    setProfileNotice('Mobility and streak saved. Your club ranks are up to date.')
  }
  // save mobility and streak values consumed by each club leaderboard

  const selectedAvatar = avatarOptions.find((avatar) => avatar.id === avatarId)
  const displayName = username || (user.name !== 'Member' ? user.name : 'Your profile')

  const completedLessonCount = useMemo(() => {
    return STRETCH_LESSONS.filter((lesson) => storedLessons[lesson.id]).length
  }, [storedLessons])

  const programs = demoPrograms.map((program) => ({
    ...program,
    weeklyTarget: weeklyTargets[program.id] ?? program.weeklyTarget,
  }))

  function updateWeeklyTarget(programId, value) {
    const target = Number(value)

    if (!Number.isInteger(target) || target < 1 || target > 7) return

    setWeeklyTargets((previous) => ({
      ...previous,
      [programId]: target,
    }))
  }

  const weeklySessions =
    programs.reduce((total, program) => total + program.sessionsThisWeek, 0) +
    completedLessonCount

  const weeklyTarget = programs.reduce(
    (total, program) => total + program.weeklyTarget,
    0,
  )

  const totalSessions =
    programs.reduce((total, program) => total + program.totalSessions, 0) +
    completedLessonCount

  const creditedSessions = programs.reduce(
    (total, program) =>
      total + Math.min(program.sessionsThisWeek, program.weeklyTarget),
    0,
  )

  const remainingSessions = weeklyTarget - creditedSessions

  const weeklyProgress = weeklyTarget > 0
    ? Math.min(Math.round((creditedSessions / weeklyTarget) * 100), 100)
    : 0

  const filteredPrograms = programs.filter((program) => {
    const goalMet = program.sessionsThisWeek >= program.weeklyTarget

    if (filter === 'in-progress') return !goalMet
    if (filter === 'goal-met') return goalMet
    return true
  })

  return (
    <main className="profile-page">
      {/* Back Arrow to Home */}
      <Link
        to="/home"
        className="home-nav-arrow left-arrow"
        aria-label="Go to Home"
      >
        ←
      </Link>

      <header className="profile-heading">
        <p className="profile-brand">StretchMaster</p>
        <h1>My profile</h1>
        <p>Keep track of your lessons, programs, and weekly progress.</p>
      </header>

      {usernameConfirmOpen && !username && (
        <ProfileDialog titleId="username-confirm-title" onClose={() => setUsernameConfirmOpen(false)}>
          <h2 id="username-confirm-title">Keep this username?</h2>
          <p>You are about to confirm <strong>{suggestedUsername}</strong>. You cannot change it later.</p>
          <div className="username-actions profile-avatar-actions">
            <button type="button" className="username-regenerate" onClick={() => setUsernameConfirmOpen(false)}>Go back</button>
            <button type="button" className="username-confirm" onClick={confirmUsername}>Confirm username</button>
          </div>
        </ProfileDialog>
      )}

      <section className="profile-card profile-identity" aria-label="Profile">
        <div className="profile-avatar-container">
          <div className="profile-avatar" aria-label={selectedAvatar?.label || 'Default avatar'}>
            {selectedAvatar?.image ? (
              <img src={selectedAvatar.image} alt={selectedAvatar.label} />
            ) : selectedAvatar ? (
              <span aria-hidden="true">{selectedAvatar.emoji}</span>
            ) : (
              <span aria-hidden="true">{getInitials(username || suggestedUsername || (user.name !== 'Member' ? user.name : ''))}</span>
            )}
          </div>
          <button
            type="button"
            className="profile-avatar-edit"
            aria-label="Edit profile picture"
            aria-expanded={avatarPickerOpen}
            aria-controls="profile-avatar-picker"
            onClick={() => avatarPickerOpen ? setAvatarPickerOpen(false) : openAvatarPicker()}
          >
            ✎
          </button>
        </div>

        <div className="profile-identity-details">
          {!username && usernameEditing ? (
            <div className="inline-username-shuffler" aria-live="polite">
              <div className="inline-username-box">
                <strong key={suggestedUsername} className="username-animated">
                  {suggestedUsername}
                </strong>
                <div className="username-actions inline-username-actions">
                  <button
                    type="button"
                    className="username-regenerate"
                    onClick={regenerateUsername}
                  >
                    Shuffle
                  </button>
                  <button
                    type="button"
                    className="username-confirm"
                    onClick={() => setUsernameConfirmOpen(true)}
                  >
                    Confirm changes
                  </button>
                  <button
                    type="button"
                    className="username-cancel"
                    onClick={() => setUsernameEditing(false)}
                  >
                    Cancel
                  </button>
                </div>
              </div>
              <p className="profile-storage-note">
                Shuffle as many times as you want. Once you confirm changes, you can never edit your username again.
              </p>
            </div>
          ) : (
            <>
              <div className="profile-name-row">
                <h2>{username || suggestedUsername}</h2>
                {!username && (
                  <button
                    type="button"
                    className="profile-username-edit"
                    aria-label="Edit username"
                    title="Choose and shuffle your username"
                    onClick={() => setUsernameEditing(true)}
                  >
                    ✎
                  </button>
                )}
              </div>
              <p>
                {user.email
                  ? user.email
                  : 'Your stretching progress, all in one place.'}
              </p>
              {username ? (
                <span className="profile-member-label">StretchMaster member · Username confirmed</span>
              ) : (
                <span className="profile-member-label">Tap the pencil to shuffle &amp; confirm your username</span>
              )}
            </>
          )}

          {!avatarId && (
            <button
              type="button"
              className="profile-avatar-prompt"
              onClick={openAvatarPicker}
            >
              Choose your profile picture
            </button>
          )}
        </div>

        <button
          type="button"
          className="profile-logout-btn"
          onClick={handleLogout}
        >
          Log out
        </button>
      </section>

      <ProfilePerformance storedLessons={storedLessons} />
      {/* // edi ranking metrics shared with club memberships */}
      <section className="profile-card profile-ranking-metrics" aria-labelledby="leaderboard-metrics-title">
        <div className="profile-section-heading">
          <div>
            <h2 id="leaderboard-metrics-title">Club ranking metrics</h2>
            <p>These values appear on your profile and update your club rankings.</p>
          </div>
        </div>
        <form onSubmit={saveLeaderboardMetrics}>
          <label>
            Mobility level
            <select
              value={mobilityLevel}
              onChange={(event) => setMobilityLevel(event.target.value)}
            >
              {[1, 2, 3, 4, 5].map((level) => (
                <option key={level} value={level}>{level} of 5</option>
              ))}
            </select>
          </label>
          <label>
            Stretch streak (days)
            <input
              type="number"
              min="0"
              step="1"
              value={streakDays}
              onChange={(event) => setStreakDays(event.target.value)}
            />
          </label>
          <button type="submit">Save ranking metrics</button>
          {profileNotice && <p role="status">{profileNotice}</p>}
        </form>
      </section>
      {/* // edit ranking metrics shared with club memberships */}

      {avatarPickerOpen && (
        <ProfileDialog titleId="profile-avatar-picker-title" onClose={() => setAvatarPickerOpen(false)}>
          <div id="profile-avatar-picker">
            <div className="profile-avatar-picker-heading">
              <div>
                <h2 id="profile-avatar-picker-title">Choose your avatar</h2>
                <p>Explore our developer collections. You can change your profile picture anytime.</p>
              </div>
              <button
                type="button"
                className="profile-avatar-close"
                onClick={() => setAvatarPickerOpen(false)}
                aria-label="Close profile picture picker"
              >
                ×
              </button>
            </div>
            <div className="profile-developer-grid">
              {developerCollections.map((developer) => (
                <section className="profile-developer-collection" key={developer.name}>
                  <h3>{developer.name}&apos;s picks</h3>
                  <div className="profile-avatar-grid">
                    {developer.avatars.map((avatar) => (
                      <button
                        type="button"
                        key={avatar.id}
                        className={`profile-avatar-option ${avatar.id === draftAvatarId ? 'is-selected' : ''}`}
                        onClick={() => setDraftAvatarId(avatar.id)}
                        aria-label={`Choose ${avatar.label} avatar`}
                        aria-pressed={avatar.id === draftAvatarId}
                      >
                        {avatar.image ? <img src={avatar.image} alt="" /> : <span aria-hidden="true">{avatar.emoji}</span>}
                      </button>
                    ))}
                  </div>
                </section>
              ))}
            </div>
            <div className="username-actions profile-avatar-actions">
              <button type="button" className="username-regenerate" onClick={() => setAvatarPickerOpen(false)}>Cancel</button>
              <button type="button" className="username-confirm" disabled={!draftAvatarId} onClick={() => chooseAvatar(draftAvatarId)}>Save avatar</button>
            </div>
          </div>
        </ProfileDialog>
      )}

      <section className="profile-stats" aria-label="Activity summary">
        <div className="profile-card profile-stat">
          <span>Total sessions</span>
          <strong>{totalSessions}</strong>
          <p>Completed across your lessons &amp; programs</p>
        </div>

        <div className="profile-card profile-stat">
          <span>This week</span>
          <strong>{weeklySessions}</strong>
          <p>Sessions completed this week</p>
        </div>

        <div className="profile-card profile-stat">
          <span>My programs</span>
          <strong>{programs.length}</strong>
          <p>Programs in your routine</p>
        </div>
      </section>

      <section className="profile-card" aria-labelledby="weekly-progress-title">
        <div className="profile-goal-overview">
          <div
            className="profile-goal-ring"
            style={{ '--goal-progress': `${weeklyProgress}%` }}
            aria-hidden="true"
          >
            <span>{weeklyTarget > 0 ? `${weeklyProgress}%` : '—'}</span>
          </div>

          <div className="profile-goal-content">
            <h2 id="weekly-progress-title">Weekly goal</h2>
            <p>
              {weeklyTarget > 0
                ? `${creditedSessions} of ${weeklyTarget} planned sessions completed`
                : 'Your weekly goal will appear when you have a program.'}
            </p>

            <progress
              className="profile-progress"
              value={weeklyProgress}
              max="100"
              aria-label="Weekly session goal completion"
            />

            <p className="profile-goal-message" aria-live="polite">
              {weeklyTarget === 0
                ? 'No activity to display yet.'
                : remainingSessions === 0
                  ? 'All weekly goals met!'
                  : `${remainingSessions} planned ${
                      remainingSessions === 1 ? 'session' : 'sessions'
                    } left this week.`}
            </p>

            <p className="profile-progress-note">
              Each program counts toward its own weekly target.
            </p>

            <button
                type="button"
                className="profile-reset-goals"
                onClick={() => setWeeklyTargets({})}
              >
                Reset sample goals
              </button>
          </div>
        </div>
      </section>

      <section aria-labelledby="my-programs-title">
        <div className="profile-programs-heading">
          <h2 id="my-programs-title">My programs</h2>

          <label className="profile-filter">
            Show
            <select
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
            >
              <option value="all">All programs</option>
              <option value="in-progress">Goal in progress</option>
              <option value="goal-met">Weekly goal met</option>
            </select>
          </label>
        </div>

        {programs.length === 0 ? (
          <div className="profile-card profile-empty">
            <h3>No programs yet</h3>
            <p>
              Your programs and session progress will appear here once
              you get started.
            </p>
          </div>
        ) : filteredPrograms.length === 0 ? (
          <div className="profile-card profile-empty">
            <h3>No matching programs</h3>
            <p>Choose another filter to see the rest of your programs.</p>
          </div>
        ) : (
          <div className="profile-program-grid">
            {filteredPrograms.map((program) => {
              const goalMet =
                program.sessionsThisWeek >= program.weeklyTarget

              return (
                <article className="profile-card" key={program.id}>
                  <span
                    className={`profile-badge ${
                      goalMet ? 'profile-badge-complete' : ''
                    }`}
                  >
                    {goalMet ? 'Weekly goal met' : 'In progress'}
                  </span>

                  <h3 className="profile-program-name">{program.name}</h3>
                  <p>{program.focus}</p>

                  <label className="profile-goal-control">
                    Weekly target
                    <select
                      value={program.weeklyTarget}
                      onChange={(event) =>
                        updateWeeklyTarget(program.id, event.target.value)
                      }
                      aria-label={`${program.name} weekly session target`}
                    >
                      {Array.from({ length: 7 }, (_, index) => index + 1).map(
                        (target) => (
                          <option key={target} value={target}>
                            {target} {target === 1 ? 'session' : 'sessions'}
                          </option>
                        ),
                      )}
                    </select>
                  </label>

                  <div className="profile-program-progress">
                    <span>This week</span>
                    <strong>
                      {program.sessionsThisWeek} / {program.weeklyTarget}{' '}
                      {program.weeklyTarget === 1 ? 'session' : 'sessions'}
                    </strong>
                  </div>

                  <progress
                    className="profile-progress"
                    value={Math.min(
                      program.sessionsThisWeek,
                      program.weeklyTarget,
                    )}
                    max={program.weeklyTarget}
                    aria-label={`${program.name} weekly goal completion`}
                  />

                  <details className="profile-exercises">
                    <summary>
                      View exercises ({program.exercises.length})
                    </summary>
                    <ul>
                      {program.exercises.map((exercise) => (
                        <li key={exercise}>{exercise}</li>
                      ))}
                    </ul>
                  </details>
                </article>
              )
            })}
          </div>
        )}
      </section>
      <ProfileLessonProgress />
      <StretchMilestones showDemo={false} />
    </main>
  )
}

export default ProfilePage
