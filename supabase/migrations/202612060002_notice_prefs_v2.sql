-- 12.06-NOTIFY.1 通知設定改版：把怕怕決定的新預設套到既有設定（其他人自己調過的項目不動）。
update papa_notice_preferences set preferences=coalesce(preferences,'{}'::jsonb)||jsonb_build_object('types',
 coalesce(preferences->'types','{}'::jsonb)
 ||jsonb_build_object('completed',coalesce(preferences->'types'->'completed','{}'::jsonb)||'{"push":false,"sound":false,"popup":false}'::jsonb)
 ||jsonb_build_object('accepted',coalesce(preferences->'types'->'accepted','{}'::jsonb)||'{"sound":false}'::jsonb)
 ||jsonb_build_object('ready',coalesce(preferences->'types'->'ready','{}'::jsonb)||'{"sound":false}'::jsonb)
 ||jsonb_build_object('comment',coalesce(preferences->'types'->'comment','{}'::jsonb)||'{"push":true}'::jsonb)
 ||jsonb_build_object('announcement',coalesce(preferences->'types'->'announcement','{}'::jsonb)||'{"push":true}'::jsonb)
 ||case when recipient like '\_\_%' then jsonb_build_object('wish',coalesce(preferences->'types'->'wish','{}'::jsonb)||'{"sound":false}'::jsonb,'feature',coalesce(preferences->'types'->'feature','{}'::jsonb)||'{"sound":false}'::jsonb) else '{}'::jsonb end);
