Pod::Spec.new do |s|
  s.name           = 'MementoEffects'
  s.version        = '0.1.0'
  s.summary        = 'Draws the thinking orb and the voice-call edge light'
  s.description    = 'Native drawing for the chat thinking orb and the voice-call edge light, so the app does not ship Skia for two effects.'
  s.license        = 'UNLICENSED'
  s.author         = 'Memento'
  s.homepage       = 'https://mymemento.io'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  s.source_files = '**/*.swift'
  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }
end
