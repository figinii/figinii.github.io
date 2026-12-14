-- Shortcode: {{< sticker image="path.png" title="Title" href="https://..." >}}
-- With no image and no title it renders a "Coming soon" placeholder in a random dashed shape.

local function escape_html(s)
  return (s:gsub("&", "&amp;"):gsub("<", "&lt;"):gsub(">", "&gt;"):gsub('"', "&quot;"))
end

local function arg(kwargs, name)
  local value = kwargs[name]
  if value == nil then
    return ""
  end
  return pandoc.utils.stringify(value)
end

local function pick(list)
  return list[math.random(#list)]
end

local function add_dependency()
  quarto.doc.add_html_dependency({
    name = "figinii-sticker",
    version = "0.2.0",
    stylesheets = { "sticker/sticker.css" },
    scripts = { "sticker/peel.js", "sticker/d3-array.min.js", "sticker/d3-contour.min.js", "sticker/sticker.js" },
    resources = { "sticker/peel-LICENSE", "sticker/d3-array-LICENSE", "sticker/d3-contour-LICENSE" },
  })
end

local function render_sticker(kwargs)
  local image = arg(kwargs, "image")
  local title = arg(kwargs, "title")
  local href = arg(kwargs, "href")
  local tilt = string.format("%.1f", math.random() * 30 - 15)
  local tag = href ~= "" and "a" or "span"
  local href_attr = href ~= "" and (' href="' .. escape_html(href) .. '"') or ""
  local style = ' style="--tilt: ' .. tilt .. 'deg"'

  if image ~= "" then
    local alt = title ~= "" and "" or "Project sticker"
    local caption = title ~= "" and ('<span class="sticker-title">' .. escape_html(title) .. "</span>") or ""
    return "<" .. tag .. ' class="sticker sticker-collected"' .. href_attr .. style .. ">"
      .. '<img class="sticker-img" src="' .. escape_html(image) .. '" alt="' .. alt .. '" loading="lazy">'
      .. caption .. "</" .. tag .. ">"
  end

  local shape = pick({ "arch", "badge", "circle", "pill" })
  local label = title ~= "" and title or "Coming soon"
  return "<" .. tag .. ' class="sticker sticker-placeholder slot-' .. shape .. '"' .. href_attr .. style .. ">"
    .. '<span class="slot-label">' .. escape_html(label) .. "</span></" .. tag .. ">"
end

return {
  ["sticker"] = function(args, kwargs, meta)
    if not quarto.doc.is_format("html") then
      local title = arg(kwargs, "title")
      return pandoc.Str(title)
    end
    add_dependency()
    return pandoc.RawInline("html", render_sticker(kwargs))
  end,
}
