import express from "express";
import bodyParser from "body-parser";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const app = express();

app.use(bodyParser.json());
app.use(express.static("public"));

// simple root health check for Render
app.get("/", (req, res) => res.send("OK"));

app.get(`/api`, async (req, res) => {
  res.json({ up: true });
});

app.post(`/api/user`, async (req, res) => {
  const result = await prisma.user.create({
    data: {
      ...req.body,
    },
  });
  res.json(result);
});

app.post(`/api/post`, async (req, res) => {
  const { title, content, authorEmail } = req.body;
  const result = await prisma.post.create({
    data: {
      title,
      content,
      published: false,
      author: { connect: { email: authorEmail } },
    },
  });
  res.json(result);
});

app.put("/api/publish/:id", async (req, res) => {
  const { id } = req.params;
  const post = await prisma.post.update({
    where: {
      id: parseInt(id),
    },
    data: { published: true },
  });
  res.json(post);
});

app.delete(`/api/post/:id`, async (req, res) => {
  const { id } = req.params;
  const post = await prisma.post.delete({
    where: {
      id: parseInt(id),
    },
  });
  res.json(post);
});

app.get(`/api/post/:id`, async (req, res) => {
  const { id } = req.params;
  const post = await prisma.post.findUnique({
    where: {
      id: parseInt(id),
    },
  });
  res.json(post);
});

app.get("/api/feed", async (req, res) => {
  const posts = await prisma.post.findMany({
    where: { published: true },
    include: { author: true },
  });
  res.json(posts);
});

app.get("/api/filterPosts", async (req, res) => {
  const { searchString } = req.query;
  const draftPosts = await prisma.post.findMany({
    where: {
      OR: [
        {
          title: {
            contains: searchString,
          },
        },
        {
          content: {
            contains: searchString,
          },
        },
      ],
    },
  });
  res.json(draftPosts);
});

// Use Render's provided PORT and bind to 0.0.0.0
const PORT = parseInt(process.env.PORT, 10) || 3000;
const HOST = "0.0.0.0";

const server = app.listen(PORT, HOST, () => {
  console.log(`🚀 Server ready at: http://${HOST}:${PORT}`);
});

// Graceful shutdown: close Prisma and server on SIGINT/SIGTERM
const shutDown = async (signal) => {
  console.log(
    `\nReceived ${signal}. Closing server and disconnecting Prisma...`
  );
  server.close(async () => {
    try {
      await prisma.$disconnect();
      console.log("Prisma disconnected, exiting.");
      process.exit(0);
    } catch (err) {
      console.error("Error during shutdown", err);
      process.exit(1);
    }
  });

  // Force exit if not closed in 10s
  setTimeout(() => {
    console.warn("Forcing shutdown.");
    process.exit(1);
  }, 10000).unref();
};

process.on("SIGINT", () => shutDown("SIGINT"));
process.on("SIGTERM", () => shutDown("SIGTERM"));
