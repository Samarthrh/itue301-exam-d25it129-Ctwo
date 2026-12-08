const EventEmitter = require('events');

class AppointmentEventEmitter extends EventEmitter {}

// Single shared EventEmitter instance across the application
const appointmentEvents = new AppointmentEventEmitter();

module.exports = appointmentEvents;
