-- Adiciona o campo external_recipients à tabela notification_alerts
ALTER TABLE notification_alerts ADD COLUMN external_recipients TEXT[] DEFAULT '{}';
