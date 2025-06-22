import asyncio
from telegram import Update
from telegram.ext import (
    ApplicationBuilder, ContextTypes, MessageHandler, filters
)

BOT_TOKEN = '7665664831:AAEMKHiqcgK_oGDUpBBRCVsgSdqkP3XTR5Q'
GROUP_IDS = [-1002534577544]
AUTHORIZED_USER_ID = 7708626625

async def handle_message(update: Update, context: ContextTypes.DEFAULT_TYPE):
    message = update.message
    if not message or not message.text:
        return

    user_id = message.from_user.id
    if user_id != AUTHORIZED_USER_ID:
        # تجاهل أي رسالة من غير المستخدم المصرح به
        return

    chat = update.effective_chat
    if chat.type == "private":
        msg_text = message.text.strip()
        for gid in GROUP_IDS:
            try:
                await context.bot.send_message(chat_id=gid, text=msg_text)
            except Exception as e:
                print(f"Failed to send to group {gid}: {e}")
        await message.reply_text("ارسل الرسالة الأخرى")

def main():
    app = ApplicationBuilder().token(BOT_TOKEN).build()
    app.add_handler(MessageHandler(filters.TEXT & ~filters.COMMAND, handle_message))
    app.run_polling()

if __name__ == "__main__":
    asyncio.run(main())