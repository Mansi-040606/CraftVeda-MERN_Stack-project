import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { validationResult } from 'express-validator';
import Workshop from '../src/models/Workshop.js';
import {
  createWorkshopValidators,
  bookWorkshopValidators
} from '../src/validators/workshopValidators.js';

const runValidators = async (validators, req) => {
  await Promise.all(validators.map((validator) => validator.run(req)));
  return validationResult(req).array();
};

const validWorkshop = () => ({
  title: 'Pottery session',
  description: 'Learn pottery',
  craftType: 'pottery',
  duration: 2,
  maxParticipants: 8,
  price: 100,
  location: {
    type: 'offline',
    venueName: 'Craft Studio',
    unit: 'S4',
    building: 'ABC Building',
    address: 'Main Road',
    landmark: 'Near Park',
    city: 'Jaipur',
    district: 'Jaipur',
    state: 'Rajasthan',
    pincode: '302001',
    country: 'India'
  },
  schedule: [{ date: '2030-01-02', startTime: '10:00', endTime: '12:00' }]
});

test('accepts in-person workshops with a complete address and fixed session', async () => {
  const req = { body: validWorkshop(), params: {}, query: {} };
  assert.deepEqual(await runValidators(createWorkshopValidators, req), []);
});

test('rejects workshop creation without a full venue address or valid session hours', async () => {
  const missingAddress = validWorkshop();
  missingAddress.location.address = '';
  const addressErrors = await runValidators(createWorkshopValidators, {
    body: missingAddress,
    params: {},
    query: {}
  });
  assert.ok(addressErrors.some((error) => error.msg.includes('complete written address')));

  const incompleteAlternative = validWorkshop();
  incompleteAlternative.location.alternativeLocation = { venueName: 'Second Studio', address: '' };
  const alternativeErrors = await runValidators(createWorkshopValidators, {
    body: incompleteAlternative,
    params: {},
    query: {}
  });
  assert.ok(alternativeErrors.some((error) => error.msg.includes('alternative venue name')));

  const invalidSession = validWorkshop();
  invalidSession.schedule[0].endTime = '09:00';
  const sessionErrors = await runValidators(createWorkshopValidators, {
    body: invalidSession,
    params: {},
    query: {}
  });
  assert.ok(sessionErrors.some((error) => error.msg.includes('end time')));
});

test('requires a published session date and fixed start/end times for booking', async () => {
  const req = {
    body: { scheduleDate: '2030-01-02', participants: 1 },
    params: { id: '507f1f77bcf86cd799439011' },
    query: {}
  };
  const errors = await runValidators(bookWorkshopValidators, req);
  assert.ok(errors.some((error) => error.path === 'startTime'));
  assert.ok(errors.some((error) => error.path === 'endTime'));
});

test('rejects workshop records without any scheduled sessions', () => {
  const workshop = new Workshop({
    artisan: new mongoose.Types.ObjectId(),
    title: 'Pottery session',
    description: 'Learn pottery',
    craftType: 'pottery',
    duration: 2,
    maxParticipants: 8,
    price: 100,
    schedule: []
  });

  assert.ok(workshop.validateSync().errors.schedule);
});
