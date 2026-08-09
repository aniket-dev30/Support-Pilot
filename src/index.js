require("dotenv").config();

const { runAgent } = require("./agent");

runAgent()
  .then(() => {
    console.log("\n✅ SupportPilot completed successfully.");
  })
  .catch((error) => {
    console.error("\n❌ SupportPilot failed:");
    console.error(error.message);
    process.exit(1);
  });