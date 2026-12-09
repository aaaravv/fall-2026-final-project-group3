const avatarImages = {
  // Dylan
  fox: '/avatars/dylan/car.jpg',
  panda: '/avatars/dylan/mountains.jpg',
  tiger: '/avatars/dylan/stocks.jpg',
  bear: '/avatars/dylan/wolf.jpg',
  // Raina
  koala: '/avatars/raina/grass.png',
  frog: '/avatars/raina/wildflowers.png',
  rabbit: '/avatars/raina/hay.png',
  penguin: '/avatars/raina/horse.png',
  // Hunter
  black: '/avatars/hunter/black.jpg',
  grass: '/avatars/hunter/grass.jpg',
  ilia: '/avatars/hunter/ilia.jpg',
  IMG_3741: '/avatars/hunter/IMG_3741.jpg',
  // Aarav
}
// delete once Aarav adds his profile pictures
const avatarEmojis = {
  owl: '🦉',
  lion: '🦁',
  dog: '🐶',
  cat: '🐱',
}

export function getAvatarImageById(avatarId) {
  if (Object.hasOwn(avatarImages, avatarId)) return avatarImages[avatarId]
  if (!Object.hasOwn(avatarEmojis, avatarId)) return undefined

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" font-size="68">${avatarEmojis[avatarId]}</text></svg>`
  return `data:image/svg+xml,${encodeURIComponent(svg)}`
}
