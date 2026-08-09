const { exec } = require("child_process");

console.log("Starting swy test...");

// Allow a mock path for CI or local testing: set SWY_MOCK=1 to simulate success.
if (process.env.SWY_MOCK === "1") {
  console.log("SWY_MOCK detected — simulating swy success output.");
  setTimeout(() => {
    console.log("CALLBACK RECEIVED");
    console.log("ERROR:", null);
    console.log("STDOUT:", "Mocked: found 0 messages matching 'Payment failed'.");
    console.log("STDERR:", "");
    console.log("swy child exited (code=0, signal=null)");
    process.exit(0);
  }, 200);
} else {
  const child = exec(
    'swy exec gmail.user.messages.get --param userId=me --param q="subject:(Payment failed)"',
    { maxBuffer: 10 * 1024 * 1024 },
    (error, stdout, stderr) => {
      console.log("CALLBACK RECEIVED");

      console.log("ERROR:");
      console.log(error);

      console.log("STDOUT:");
      console.log(stdout);

      console.log("STDERR:");
      console.log(stderr);
    }
  );

  // If the `swy` call hangs or takes too long, ensure the test process finishes
  // and return a non-zero exit code so CI detects a failure.
  const KILL_TIMEOUT = 8000; // ms
  const killTimer = setTimeout(() => {
    console.log(`No response after ${KILL_TIMEOUT}ms — killing swy child process.`);
    try {
      child.kill();
    } catch (e) {
      // ignore
    }
    // exit non-zero to indicate failure in CI.
    process.exit(2);
  }, KILL_TIMEOUT);

  child.on("exit", (code, signal) => {
    clearTimeout(killTimer);
    console.log(`swy child exited (code=${code}, signal=${signal})`);
    // propagate child exit code (0 considered success)
    process.exit(code || 0);
  });
}