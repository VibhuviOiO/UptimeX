module.exports = {
    apps: [
        {
            name: "uptimex",
            script: "node",
            args: "--run start-server",
            interpreter: "none",
            cwd: __dirname,
        },
    ],
};
