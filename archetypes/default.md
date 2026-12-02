---
title: {{ replace .File.ContentBaseName "-" " " | title | jsonify }}
slug: {{ .File.ContentBaseName | urlize | jsonify }}
categories: ""
date: {{ .Date }}
draft: true
---
