RegisterCommand('hotel', function()
    SetNuiFocus(true, true)
    SendNUIMessage({ action = 'openMenu' })
end, false)
