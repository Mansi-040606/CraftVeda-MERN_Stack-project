// WHERE USED: Home, Workshops, WorkshopDetail, ArtisanWorkshops, MyBookings,
// and pages/Admin/Workshops.
// HOW USED: two pure helpers — formatWorkshopAddress renders a location
// object as a comma-joined address string, isUpcomingWorkshopSession tells
// whether a session start time is still in the future.

// WHERE USED: Home, Workshops, WorkshopDetail, ArtisanWorkshops, MyBookings,
// Admin/Workshops (list rows and export payloads).
// HOW USED: joins non-empty address fields of a workshop location (skipping
// online sessions and duplicates); returns '' for online/missing locations.
export const formatWorkshopAddress = (location) => {
  if (!location || location.type === 'online') return '';

  const addressParts = [
    location.unit,
    location.building,
    location.address,
    location.landmark,
    location.city,
    location.district,
    location.state,
    location.pincode,
    location.country || 'India',
  ].map((part) => String(part || '').trim()).filter(Boolean);

  return addressParts
    .filter((part, index) =>
      !addressParts.slice(0, index).some((existing) =>
        existing.toLocaleLowerCase().includes(part.toLocaleLowerCase())
      )
    )
    .join(', ');
};

// WHERE USED: Home, Workshops, WorkshopDetail (filtering "upcoming" session slots).
// HOW USED: true when the session's date + startTime (IST) is after `now`;
// false for missing/invalid date or time.
export const isUpcomingWorkshopSession = (session, now = Date.now()) => {
  if (!session?.date || !session?.startTime) return false;
  const date = new Date(session.date);
  const [hours, minutes] = String(session.startTime).split(':').map(Number);
  if (Number.isNaN(date.getTime()) || !Number.isInteger(hours) || !Number.isInteger(minutes)) return false;

  const startAt = Date.UTC(
    date.getUTCFullYear(),
    date.getUTCMonth(),
    date.getUTCDate(),
    hours,
    minutes
  ) - 330 * 60 * 1000;

  return startAt > now;
};
