const mongoose = require('mongoose');
const {
  ALLOWED_TIME_SLOTS,
  ALLOWED_VISIT_TYPES,
  normalizeDateToUTCMidnight,
  getTodayUTCMidnight,
} = require('../utils/constants');

/**
 * Validates POST /api/v1/appointments request body before any database call.
 * Checks doctorId ObjectId validity, non-past date, allowed timeSlot, and allowed visitType.
 */
function validateAppointment(req, res, next) {
  const { doctorId, date, timeSlot, visitType } = req.body || {};

  if (!doctorId || !mongoose.isValidObjectId(doctorId)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid or missing doctorId.',
    });
  }

  const normalizedDate = normalizeDateToUTCMidnight(date);
  if (!normalizedDate) {
    return res.status(400).json({
      success: false,
      message: 'Invalid or missing appointment date.',
    });
  }

  if (normalizedDate < getTodayUTCMidnight()) {
    return res.status(400).json({
      success: false,
      message: 'Appointment date cannot be in the past.',
    });
  }

  if (!timeSlot || !ALLOWED_TIME_SLOTS.includes(timeSlot)) {
    return res.status(400).json({
      success: false,
      message: `Invalid timeSlot. Allowed slots: ${ALLOWED_TIME_SLOTS.join(', ')}.`,
    });
  }

  if (visitType !== undefined && !ALLOWED_VISIT_TYPES.includes(visitType)) {
    return res.status(400).json({
      success: false,
      message: `Invalid visitType. Allowed types: ${ALLOWED_VISIT_TYPES.join(', ')}.`,
    });
  }

  // Attach normalized values for the route handler
  req.normalizedDate = normalizedDate;
  return next();
}

module.exports = validateAppointment;
