-- 清掉排查期间被探测占满的建场配额，避免正常发起人继续被挡住
delete from create_quota;
