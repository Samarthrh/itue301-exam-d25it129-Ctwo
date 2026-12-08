const appointmentEvents = require('../events/appointmentEvents');

/**
 * Simulates an asynchronous SMS reminder taking 2 seconds without blocking the HTTP response.
 */
appointmentEvents.on('appointment-booked', async ({ appointmentNo, doctorName, date, timeSlot }) => {
  try {
    const startTimestamp = new Date().toISOString();
    const formattedDate = new Date(date).toISOString().split('T')[0];
    console.log(
      `[REMINDER] start [${startTimestamp}] Sending SMS for ${appointmentNo} (${doctorName}, ${formattedDate} at ${timeSlot})`
    );

    await new Promise((resolve) => setTimeout(resolve, 2000));

    const doneTimestamp = new Date().toISOString();
    console.log(
      `[REMINDER] done  [${doneTimestamp}] SMS reminder sent for ${appointmentNo}`
    );
  } catch (err) {
    console.error(`[REMINDER] error [${new Date().toISOString()}]:`, err.message);
  }
});

appointmentEvents.on('error', (err) => {
  console.error('[REMINDER] EventEmitter error:', err.message);
});
