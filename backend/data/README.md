Put a threat feed here as `blocklist.txt`, one link or host per line. The API imports it at startup and entries expire after 30 days.

```bash
curl -fsS https://openphish.com/feed.txt -o backend/data/blocklist.txt
```

Do not import the same feed that the notebook uses for its fresh-link test and then quote that test as a blocklist result.
