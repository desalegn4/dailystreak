export function initials(name) {
  return name.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase()
}

export function daysThisMonth() {
  return new Date().getDate()
}
