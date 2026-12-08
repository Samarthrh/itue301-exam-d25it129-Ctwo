const express = require('express');
const Appointment = require('../models/Appointment');
const Doctor = require('../models/Doctor');
const authGuard = require('../middleware/authGuard');
const authorize = require('../middleware/authorize');
const validateAppointment = require('../middleware/validateAppointment');
const appointmentEvents = require('../events/appointmentEvents');
const {
  NEXT_STATUS_MAP,
  calculateAppointmentFee,
} = require('../utils/constants');

const router = express.Router();

/**
 * Generates a unique MediSlot appointment number (e.g., MS1733645123456789).
 */
function generateAppointmentNo() {
  const randomDigits = Math.floor(100 + Math.random() * 900);
  return `MS${Date.now()}${randomDigits}`;
}

/**
 * POST /api/v1/appointments
 * Books an appointment for the authenticated patient, computes fee server-side,
 * prevents slot clashes, and emits an asynchronous reminder event.
 */
router.post(
  '/',
  authGuard,
  authorize('patient'),
  validateAppointment,
  async (req, res, next) => {
    try {
      const { doctorId, timeSlot, visitType } = req.body;
      const appointmentDate = req.normalizedDate;
      const resolvedVisitType = visitType || 'in-person';

      const doctor = await Doctor.findById(doctorId);
      if (!doctor || !doctor.isAvailable) {
        return res.status(400).json({
          success: false,
          message: 'Selected doctor does not exist or is currently unavailable.',
        });
      }

      const clash = await Appointment.findOne({
        doctorId,
        date: appointmentDate,
        timeSlot,
        status: { $ne: 'cancelled' },
      });

      if (clash) {
        return res.status(409).json({
          success: false,
          message: 'This slot is already booked for the selected doctor and date.',
        });
      }

      const computedFee = calculateAppointmentFee(doctor.consultationFee, resolvedVisitType);

      const appointment = await Appointment.create({
        appointmentNo: generateAppointmentNo(),
        patientId: req.user.id,
        doctorId: doctor._id,
        date: appointmentDate,
        timeSlot,
        visitType: resolvedVisitType,
        fee: computedFee,
        status: 'booked',
      });

      // Emit event asynchronously; do not block the 201 HTTP response
      appointmentEvents.emit('appointment-booked', {
        appointmentNo: appointment.appointmentNo,
        doctorName: doctor.name,
        date: appointment.date,
        timeSlot: appointment.timeSlot,
      });

      return res.status(201).json({
        success: true,
        appointment,
      });
    } catch (err) {
      return next(err);
    }
  }
);

/**
 * GET /api/v1/appointments
 * Doctor-only endpoint to list all clinic appointments for status management.
 */
router.get('/', authGuard, authorize('doctor'), async (req, res, next) => {
  try {
    const appointments = await Appointment.find()
      .sort({ date: -1, createdAt: -1 })
      .populate('patientId', 'name phone')
      .populate('doctorId', 'name specialization');

    return res.status(200).json({
      success: true,
      appointments,
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * GET /api/v1/appointments/my
 * Lists all appointments for the logged-in patient, newest date first.
 */
router.get('/my', authGuard, authorize('patient'), async (req, res, next) => {
  try {
    const appointments = await Appointment.find({ patientId: req.user.id })
      .sort({ date: -1, createdAt: -1 })
      .populate('doctorId', 'name specialization');

    return res.status(200).json({
      success: true,
      appointments,
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * PATCH /api/v1/appointments/:id/cancel
 * Cancels a booked appointment belonging to the authenticated user.
 */
router.patch('/:id/cancel', authGuard, async (req, res, next) => {
  try {
    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: 'Appointment not found.',
      });
    }

    if (appointment.patientId.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: you can only cancel your own appointments.',
      });
    }

    if (appointment.status !== 'booked') {
      return res.status(400).json({
        success: false,
        message: `Only booked appointments can be cancelled (current status: ${appointment.status}).`,
      });
    }

    appointment.status = 'cancelled';
    await appointment.save();
    await appointment.populate('doctorId', 'name specialization');

    return res.status(200).json({
      success: true,
      appointment,
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * PATCH /api/v1/appointments/:id/status
 * Doctor-only endpoint to advance appointment status forward:
 * booked -> checked-in -> in-consultation -> completed.
 */
router.patch('/:id/status', authGuard, authorize('doctor'), async (req, res, next) => {
  try {
    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: 'Appointment not found.',
      });
    }

    const nextStatus = NEXT_STATUS_MAP[appointment.status];
    if (!nextStatus) {
      return res.status(400).json({
        success: false,
        message: `Appointment in '${appointment.status}' state cannot be moved forward.`,
      });
    }

    if (req.body && req.body.status !== undefined && req.body.status !== nextStatus) {
      return res.status(400).json({
        success: false,
        message: `Invalid status transition from '${appointment.status}' to '${req.body.status}'. Next allowed status is '${nextStatus}'.`,
      });
    }

    appointment.status = nextStatus;
    await appointment.save();
    await appointment.populate('patientId', 'name phone');
    await appointment.populate('doctorId', 'name specialization');

    return res.status(200).json({
      success: true,
      appointment,
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
