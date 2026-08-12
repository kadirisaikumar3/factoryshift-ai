const express = require("express");

const { getAllTariffs } = require("../controllers/tariffController");

const router = express.Router();

router.get("/", getAllTariffs);

module.exports = router;
