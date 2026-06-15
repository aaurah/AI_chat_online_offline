import { Router } from "express";
import { db } from "@workspace/db";
import { conversationsTable, messagesTable } from "@workspace/db";
import type { Attachment } from "@workspace/db";
import { eq, sql, desc, count } from "drizzle-orm";
import { streamAIResponse } from "../../lib/ai-provider";
import {
  CreateConversationBody,
  GetConversationParams,
  DeleteConversationParams,
  ListMessagesParams,
  SendMessageParams,
  SendMessageBody,
} from "@workspace/api-zod";

const router = Router();

// GET /conversations
router.get("/", async (req, res) => {
  const rows = await db
    .select({
      id: conversationsTable.id,
      title: conversationsTable.title,
      createdAt: conversationsTable.createdAt,
      updatedAt: conversationsTable.updatedAt,
      messageCount: count(messagesTable.id),
    })
    .from(conversationsTable)
    .leftJoin(messagesTable, eq(messagesTable.conversationId, conversationsTable.id))
    .groupBy(conversationsTable.id)
    .orderBy(desc(conversationsTable.updatedAt));
  res.json(rows);
});

// GET /conversations/stats
router.get("/stats", async (req, res) => {
  const [[totalConvRow], [totalMsgRow], [todayRow]] = await Promise.all([
    db.select({ count: count() }).from(conversationsTable),
    db.select({ count: count() }).from(messagesTable),
    db.select({ count: count() }).from(conversationsTable).where(
      sql`DATE(${conversationsTable.createdAt}) = CURRENT_DATE`
    ),
  ]);
  res.json({
    totalConversations: Number(totalConvRow?.count ?? 0),
    totalMessages: Number(totalMsgRow?.count ?? 0),
    todayConversations: Number(todayRow?.count ?? 0),
  });
});

// POST /conversations
router.post("/", async (req, res) => {
  const parsed = CreateConversationBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Invalid body" }); return; }

  const [conv] = await db
    .insert(conversationsTable)
    .values({ title: parsed.data.title })
    .returning();
  res.status(201).json({ ...conv, messageCount: 0 });
});

// GET /conversations/:id
router.get("/:id", async (req, res) => {
  const parsed = GetConversationParams.safeParse({ id: Number(req.params.id) });
  if (!parsed.success) { res.status(400).json({ error: "Invalid id" }); return; }

  const [conv] = await db
    .select()
    .from(conversationsTable)
    .where(eq(conversationsTable.id, parsed.data.id));
  if (!conv) { res.status(404).json({ error: "Not found" }); return; }

  const msgs = await db
    .select()
    .from(messagesTable)
    .where(eq(messagesTable.conversationId, conv.id))
    .orderBy(messagesTable.createdAt);

  res.json({ ...conv, messages: msgs });
});

// DELETE /conversations/:id
router.delete("/:id", async (req, res) => {
  const parsed = DeleteConversationParams.safeParse({ id: Number(req.params.id) });
  if (!parsed.success) { res.status(400).json({ error: "Invalid id" }); return; }

  const [deleted] = await db
    .delete(conversationsTable)
    .where(eq(conversationsTable.id, parsed.data.id))
    .returning();
  if (!deleted) { res.status(404).json({ error: "Not found" }); return; }

  res.status(204).send();
});

// GET /conversations/:id/messages
router.get("/:id/messages", async (req, res) => {
  const parsed = ListMessagesParams.safeParse({ id: Number(req.params.id) });
  if (!parsed.success) { res.status(400).json({ error: "Invalid id" }); return; }

  const msgs = await db
    .select()
    .from(messagesTable)
    .where(eq(messagesTable.conversationId, parsed.data.id))
    .orderBy(messagesTable.createdAt);
  res.json(msgs);
});

// POST /conversations/:id/messages — SSE streaming
router.post("/:id/messages", async (req, res) => {
  const paramParsed = SendMessageParams.safeParse({ id: Number(req.params.id) });
  const bodyParsed = SendMessageBody.safeParse(req.body);
  if (!paramParsed.success || !bodyParsed.success) {
    res.status(400).json({ error: "Invalid request" }); return;
  }

  const convId = paramParsed.data.id;
  const userContent = bodyParsed.data.content;
  const attachments = bodyParsed.data.attachments ?? null;

  // Verify conversation exists
  const [conv] = await db
    .select()
    .from(conversationsTable)
    .where(eq(conversationsTable.id, convId));
  if (!conv) { res.status(404).json({ error: "Not found" }); return; }

  // Save user message with attachments
  const storedAttachments: Attachment[] | null = attachments?.map((a) => ({
    type: "image" as const,
    mediaType: a.mediaType,
    data: a.data,
  })) ?? null;
  await db.insert(messagesTable).values({
    conversationId: convId,
    role: "user",
    content: userContent,
    attachments: storedAttachments,
  });

  // Update conversation updatedAt
  await db.update(conversationsTable)
    .set({ updatedAt: new Date() })
    .where(eq(conversationsTable.id, convId));

  // Get conversation history
  const history = await db
    .select()
    .from(messagesTable)
    .where(eq(messagesTable.conversationId, convId))
    .orderBy(messagesTable.createdAt);

  // Set up SSE
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  try {
    const fullResponse = await streamAIResponse(
      history.map((m) => ({ role: m.role as "user" | "assistant", content: m.content, attachments: m.attachments })),
      (chunk) => {
        res.write(`data: ${JSON.stringify({ content: chunk })}\n\n`);
      }
    );

    // Save assistant message
    await db.insert(messagesTable).values({
      conversationId: convId,
      role: "assistant",
      content: fullResponse,
    });

    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "AI provider error";
    res.write(`data: ${JSON.stringify({ error: msg, done: true })}\n\n`);
  }

  res.end();
});

export default router;
