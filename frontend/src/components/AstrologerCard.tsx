import { Avatar } from './Avatar'
import { Button } from './Button'
import { Card } from './Card'

import type { CallPreferences } from '../api/astrologer'

export type AstrologerCardProfile = Partial<CallPreferences> & {
  description?: string
  displayName: string
  expertise: string[]
  experienceYears: number
  id: string
  languages: string[]
  photoUrl?: string | null
}

type AstrologerCardProps = {
  onCall: () => void
  profile: AstrologerCardProfile
}

export function AstrologerCard({ onCall, profile }: AstrologerCardProps) {
  return (
    <Card className="astrologer-card" interactive>
      <div className="astrologer-card__header">
        <Avatar id={profile.id} name={profile.displayName} size={56} src={profile.photoUrl} />
        <div>
          <h3>{profile.displayName || 'Your display name'}</h3>
          <p className="astrologer-card__experience">
            {profile.experienceYears} {profile.experienceYears === 1 ? 'year' : 'years'} of experience
          </p>
        </div>
      </div>
      {profile.description && <p className="astrologer-card__bio">{profile.description}</p>}
      {profile.expertise.length || profile.languages.length ? (
        <dl className="astrologer-card__details">
          {profile.expertise.length ? (
            <div>
              <dt>Expertise</dt>
              <dd>{profile.expertise.join(', ')}</dd>
            </div>
          ) : null}
          {profile.languages.length ? (
            <div>
              <dt>Languages</dt>
              <dd>{profile.languages.join(', ')}</dd>
            </div>
          ) : null}
        </dl>
      ) : null}
      <Button disabled={profile.acceptsNormal === false && profile.acceptsUrgent === false && profile.acceptsSubscription === false} className="astrologer-card__call" onClick={onCall}>
        <svg aria-hidden="true" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.6" viewBox="0 0 24 24"><path d="m7 3 3 5-2 2a14 14 0 0 0 6 6l2-2 5 3-1 4C11 23 1 13 3 4Z" /></svg>
        {profile.acceptsNormal === false && profile.acceptsUrgent === false && profile.acceptsSubscription === false ? 'Bookings paused' : 'Call'}
      </Button>
    </Card>
  )
}
