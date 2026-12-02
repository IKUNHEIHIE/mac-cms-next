ALTER TABLE mac_vod
  ADD INDEX mac_vod_status_type_year_letter_time_idx (vod_status, type_id, vod_year, vod_letter, vod_time),
  ALGORITHM=INPLACE, LOCK=NONE;
