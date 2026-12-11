import { Link } from 'react-router-dom'

/** public privacy page. Google needs a privacy-policy link before the sign-in app can be published */
export default function Privacy() {
  return (
    <>
      <h1>Privacy</h1>
      <p>
        B@B (Booking at Brown) is a student project for Brown University&apos;s CS 0320. It helps Brown students,
        faculty, and staff find and request rooms.
      </p>
      <h2>What we collect</h2>
      <ul>
        <li>Your name and Brown email address, from Google sign-in or the email sign-in link.</li>
        <li>The room requests and bookings you make, and saved rooms.</li>
      </ul>
      <h2>How we use it</h2>
      <ul>
        <li>To sign you in and limit access to Brown accounts.</li>
        <li>To show you your bookings, and to show approvers who requested their rooms.</li>
        <li>To suggest rooms. Room suggestions use booking counts only, never who booked.</li>
      </ul>
      <p>We don&apos;t sell or share your information, and we don&apos;t use it for ads.</p>
      <h2>Questions or deletion</h2>
      <p>Contact the B@B team through the CS 0320 course staff to ask about or delete your data.</p>
      <p><Link to="/">Back to B@B</Link></p>
    </>
  )
}
