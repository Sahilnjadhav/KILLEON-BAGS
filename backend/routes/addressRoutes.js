const express = require('express');
const router = express.Router();
const {
  addAddress,
  getAddresses,
  getAddressById,
  updateAddress,
  deleteAddress,
  setDefaultAddress,
} = require('../controllers/addressController');
const { protect } = require('../middleware/authMiddleware');

// All address routes require authenticated user
router.use(protect);

router.route('/')
  .post(addAddress)
  .get(getAddresses);

router.route('/:id')
  .get(getAddressById)
  .put(updateAddress)
  .delete(deleteAddress);

router.route('/:id/default')
  .patch(setDefaultAddress);

module.exports = router;
