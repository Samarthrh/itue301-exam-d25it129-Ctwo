export default function DoctorPanel() {
  return (
    <section className="page-container">
      <div className="panel">
        <h1>Doctor Panel</h1>
        <p className="subtitle">
          Consultation workflow tools for moving patients through their clinic visit.
        </p>

        <div className="placeholder-box">
          <h2>Appointment Status Updates</h2>
          <p>
            Placeholder for advancing patient appointments along the forward-only clinic
            pipeline: <strong>booked → checked-in → in-consultation → completed</strong>, and
            toggling doctor availability.
          </p>
        </div>
      </div>
    </section>
  );
}
