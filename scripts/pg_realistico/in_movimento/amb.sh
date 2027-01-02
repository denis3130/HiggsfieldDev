# velocita': senza questo ogni passo dura molto di piu' (memoria grande riusata invece che resa al sistema, fili fermi sui loro processori)
export LD_PRELOAD=libjemalloc.so.2 MALLOC_CONF=thp:always,metadata_thp:auto,dirty_decay_ms:-1,muzzy_decay_ms:-1 KMP_AFFINITY=granularity=fine,compact,1,0 KMP_BLOCKTIME=1
