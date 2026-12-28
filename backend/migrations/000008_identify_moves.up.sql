-- A move of set-aside money carries the ID made on the device, so sending it twice moves it once.
ALTER TABLE allocations ADD COLUMN client_id uuid, ADD UNIQUE (user_id, client_id);
